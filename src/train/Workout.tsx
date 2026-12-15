import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { dayOf } from '../journal/days';
import { ConfirmButton } from '../components/ConfirmButton';
import { strike } from '../spirit/bell';
import { ExercisePicture } from './pictures';
import {
  STATIONS,
  allExercises,
  clock,
  exerciseOf,
  filledIn,
  isActivity,
  lastSets,
  loggedSeconds,
  moveToDay,
  newSets,
  paceOf,
  personalBests,
  prefill,
  setText,
  setsThatCount,
  stationName,
  withPace,
  type Exercise,
  type Kind,
  type Running,
  type SetEntry,
  type TrainingSettings,
  type Workout,
} from './training';

interface Props {
  running: Running;
  workouts: Workout[];
  settings: TrainingSettings;
  onChange: (r: Running) => void;
  onFinish: () => void;
  onDiscard: () => void;
  onNewExercise: (e: Exercise) => void;
}

/** Cancels the bell waiting at the end of the current rest. */
let cancelDing: (() => void) | null = null;
function stopDing() {
  cancelDing?.();
  cancelDing = null;
}

/** A workout in progress: each exercise and its sets, ticked off as they're done. */
export function WorkoutEditor({ running: r, workouts, settings, onChange, onFinish, onDiscard, onNewExercise }: Props) {
  const [picking, setPicking] = useState(r.entries.length === 0);
  const now = useNow(!r.editing);
  const canSave = setsThatCount(r).length > 0 && (!r.logged || !!loggedSeconds(r));
  const bests = useMemo(() => personalBests(workouts, r, settings, r.logged ? filledIn : (x) => x.done), [workouts, r, settings]);

  const setEntry = (i: number, sets: SetEntry[], rest = r.rest?.entry === i ? undefined : r.rest) =>
    onChange({ ...r, entries: r.entries.map((e, k) => (k === i ? { ...e, sets } : e)), rest });

  /** The rest after ticking off set `k` of exercise `i`. The bell is scheduled now so it rings on time even with the phone locked. */
  const startRest = (i: number, k: number): Running['rest'] => {
    stopDing();
    const seconds = settings.restSeconds;
    if (r.editing || !seconds) return undefined;
    cancelDing = strike(seconds, 880);
    return { entry: i, set: k, seconds, endsAt: Date.now() + seconds * 1000 };
  };
  const endRest = () => {
    stopDing();
    onChange({ ...r, rest: undefined });
  };

  // When the rest runs out the bell rings (already scheduled); a buzz too, and the bar goes.
  useEffect(() => {
    if (r.rest && now >= r.rest.endsAt) {
      cancelDing = null;
      navigator.vibrate?.([200, 100, 200]);
      onChange({ ...r, rest: undefined });
    }
  }, [now, r, onChange]);

  return (
    <div className={r.logged ? 'wk logging' : 'wk'}>
      <div className="wk-head">
        <input className="wk-name" value={r.name} placeholder="Workout" aria-label="Workout name" onChange={(e) => onChange({ ...r, name: e.target.value })} />
        {!r.editing && <span className="wk-clock">{clock((now - Date.parse(r.startedAt)) / 1000)}</span>}
      </div>
      {r.editing && (
        <div className="wk-when">
          <label className="wk-when-field">
            <span>Date</span>
            <input
              type="date"
              value={r.day ?? dayOf(new Date(r.startedAt))}
              max={dayOf()}
              onChange={(e) => e.target.value && onChange(moveToDay(r, e.target.value))}
            />
          </label>
          {r.logged && (
            <label className="wk-when-field">
              <span>Total time</span>
              <TimeInput label="Total time" hours seconds={r.seconds} hint={loggedSeconds({ ...r, seconds: undefined })} onChange={(v) => onChange({ ...r, seconds: v })} />
            </label>
          )}
        </div>
      )}

      {r.entries.map((e, i) => {
        const ex = exerciseOf(e.exerciseId, settings);
        const last = lastSets(workouts.filter((w) => w.id !== r.id), ex.id);
        return (
          <section key={`${e.exerciseId}-${i}`} className="wk-ex">
            <header className="wk-ex-head">
              <ExercisePicture exercise={ex} className="wk-ex-pic" />
              <span className="wk-ex-name">{ex.name}</span>
              <span className="wk-ex-station">{stationName(ex.station)}</span>
              <button
                className="wk-x"
                aria-label={`Remove ${ex.name}`}
                onClick={() => {
                  if (r.rest) stopDing();
                  onChange({ ...r, entries: r.entries.filter((_, k) => k !== i), rest: undefined });
                }}
              >
                ×
              </button>
            </header>
            {isActivity(ex) ? (
              <>
                <ActivityFields
                  set={e.sets[0] ?? { done: false }}
                  kind={ex.kind}
                  unit={settings.unit}
                  last={last[0] ? setText(last[0], ex.kind, settings.unit, true) : ''}
                  // An activity counts once it has a number in it; there's nothing to tick off.
                  onChange={(next) => setEntry(i, [{ ...next, done: filledIn(next) }], r.rest)}
                />
                <BestMarks bests={bests[i] ?? []} />
              </>
            ) : (
            <>
            <div className={`wk-sets kind-${ex.kind}`}>
              <div className="wk-row wk-labels">
                <span>Set</span>
                <span>Last</span>
                <SetLabels kind={ex.kind} unit={settings.unit} />
                {!r.logged && <span aria-hidden>✓</span>}
              </div>
              {e.sets.map((s, k) => (
                <Fragment key={k}>
                <SetRow
                  n={k + 1}
                  set={s}
                  kind={ex.kind}
                  last={last[k] ? setText(last[k], ex.kind, settings.unit) : ''}
                  check={!r.logged}
                  onChange={(next) => {
                    // Ticking a set off carries its numbers down to the empty sets after it.
                    const { done: _d, ...nums } = next;
                    const empty = (x: SetEntry) => x.reps === undefined && x.weight === undefined && x.distance === undefined && x.seconds === undefined;
                    const carry = next.done && !s.done;
                    const resting = r.rest?.entry === i && r.rest.set === k;
                    if (s.done && !next.done && resting) stopDing();
                    const rest = carry ? startRest(i, k) : s.done && !next.done && resting ? undefined : r.rest;
                    setEntry(i, e.sets.map((x, j) => (j === k ? next : carry && j > k && !x.done && empty(x) ? { ...nums, done: false } : x)), rest);
                  }}
                  onRemove={e.sets.length > 1 ? () => setEntry(i, e.sets.filter((_, j) => j !== k)) : undefined}
                />
                {r.rest?.entry === i && r.rest.set === k && <RestBar rest={r.rest} now={now} onSkip={endRest} />}
                <BestMarks bests={(bests[i] ?? []).filter((b) => b.set === k)} />
                </Fragment>
              ))}
              <BestMarks bests={(bests[i] ?? []).filter((b) => b.set === undefined)} />
            </div>
            <button
              className="link wk-addset"
              onClick={() => {
                const prev = e.sets[e.sets.length - 1];
                const { done: _d, ...nums } = prev ?? prefill(workouts, ex.id, 1)[0];
                setEntry(i, [...e.sets, { ...nums, done: false }]);
              }}
            >
              + Set
            </button>
            </>
            )}
          </section>
        );
      })}

      {picking ? (
        <ExercisePicker
          settings={settings}
          onPick={(ex) => {
            onChange({ ...r, entries: [...r.entries, { exerciseId: ex.id, sets: newSets(workouts, ex) }] });
            setPicking(false);
          }}
          onNew={(ex) => {
            onNewExercise(ex);
            onChange({ ...r, entries: [...r.entries, { exerciseId: ex.id, sets: newSets(workouts, ex) }] });
            setPicking(false);
          }}
          onClose={r.entries.length ? () => setPicking(false) : undefined}
        />
      ) : (
        <button className="button secondary wk-addex" onClick={() => setPicking(true)}>
          + Exercise
        </button>
      )}

      <div className="wk-foot">
        <button className="button" disabled={!canSave} onClick={() => (stopDing(), onFinish())}>
          {r.editing ? 'Save' : 'Finish'}
        </button>
        <ConfirmButton
          label={r.editing ? 'Cancel' : 'Discard'}
          message={r.editing ? 'Leave without saving these changes?' : 'Throw this workout away?'}
          confirmLabel={r.editing ? 'Leave' : 'Discard'}
          danger={!r.editing}
          onConfirm={() => (stopDing(), onDiscard())}
        />
      </div>
    </div>
  );
}

/** A run, a ride, a game: one effort, so distance, time and pace (or just time) rather than sets. */
function ActivityFields({ set, kind, unit, last, onChange }: { set: SetEntry; kind: Kind; unit: 'lb' | 'kg'; last: string; onChange: (s: SetEntry) => void }) {
  const dist = unit === 'lb' ? 'mi' : 'km';
  return (
    <div className="act">
      <div className="act-fields">
        {kind === 'cardio' && (
          <div className="act-field">
            <span className="act-label">Distance</span>
            <span className="act-box act-dist">
              <NumInput label="Distance" value={set.distance} decimal onChange={(v) => onChange({ ...set, distance: v })} />
              <span className="act-unit">{dist}</span>
            </span>
          </div>
        )}
        <div className="act-field">
          <span className="act-label">Time</span>
          <TimeInput label="Time" hours seconds={set.seconds} onChange={(v) => onChange({ ...set, seconds: v })} />
        </div>
        {kind === 'cardio' && (
          <div className="act-field">
            <span className="act-label">Pace</span>
            <span className="act-box">
              <TimeInput label="Pace" seconds={paceOf(set)} onChange={(p) => onChange(withPace(set, p))} />
              <span className="act-unit">/{dist}</span>
            </span>
          </div>
        )}
      </div>
      {last && <p className="act-last">Last time: {last}</p>}
    </div>
  );
}

/** Personal bests a set (or a whole exercise) just made. */
export function BestMarks({ bests }: { bests: { label: string }[] }) {
  return bests.length ? <div className="pb-marks">{bests.map((b) => <span key={b.label} className="pb">★ {b.label}</span>)}</div> : null;
}

/** The rest after a set: a bar running down to the next one. Tap it to skip the rest. */
function RestBar({ rest, now, onSkip }: { rest: NonNullable<Running['rest']>; now: number; onSkip: () => void }) {
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const elapsed = rest.seconds - (rest.endsAt - Date.now()) / 1000;
  return (
    <button className="wk-rest" onClick={onSkip} aria-label={`Rest, ${left} seconds left. Skip`}>
      <span className="wk-rest-track">
        <span key={rest.endsAt} className="wk-rest-fill" style={{ animationDuration: `${rest.seconds}s`, animationDelay: `${-elapsed}s` }} />
      </span>
      <span className="wk-rest-time">{clock(left)}</span>
    </button>
  );
}

function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [on]);
  return now;
}

function SetLabels({ kind, unit }: { kind: Kind; unit: 'lb' | 'kg' }) {
  switch (kind) {
    case 'weight':
      return (
        <>
          <span>Reps</span>
          <span>{unit}</span>
        </>
      );
    case 'reps':
      return <span>Reps</span>;
    case 'time':
      return <span>Time</span>;
    case 'cardio':
      return (
        <>
          <span>{unit === 'lb' ? 'mi' : 'km'}</span>
          <span>Time</span>
          <span>Pace</span>
        </>
      );
  }
}

interface RowProps {
  n: number;
  set: SetEntry;
  kind: Kind;
  last: string;
  /** Show the box to tick the set off. */
  check: boolean;
  onChange: (s: SetEntry) => void;
  onRemove?: () => void;
}

function SetRow({ n, set, kind, last, check, onChange, onRemove }: RowProps) {
  const field = (k: 'reps' | 'weight' | 'distance', label: string) => (
    <NumInput label={`Set ${n} ${label}`} value={set[k]} decimal={k !== 'reps'} onChange={(v) => onChange({ ...set, [k]: v })} />
  );
  const time = <TimeInput label={`Set ${n} time`} seconds={set.seconds} onChange={(v) => onChange({ ...set, seconds: v })} />;
  return (
    <div className={set.done ? 'wk-row done' : 'wk-row'}>
      <span className="wk-n">
        {onRemove ? (
          <button className="wk-n-btn" aria-label={`Remove set ${n}`} onClick={onRemove}>
            {n}
          </button>
        ) : (
          n
        )}
      </span>
      <span className="wk-last">{last}</span>
      {kind === 'weight' && (
        <>
          {field('reps', 'reps')}
          {field('weight', 'weight')}
        </>
      )}
      {kind === 'reps' && field('reps', 'reps')}
      {kind === 'time' && time}
      {kind === 'cardio' && (
        <>
          {field('distance', 'distance')}
          {time}
          <TimeInput
            label={`Set ${n} pace`}
            seconds={paceOf(set)}
            onChange={(p) => onChange(withPace(set, p))}
          />
        </>
      )}
      {check && (
        <label className="wk-check">
          <input type="checkbox" checked={set.done} aria-label={`Set ${n} done`} onChange={(e) => onChange({ ...set, done: e.target.checked })} />
          <span aria-hidden />
        </label>
      )}
    </div>
  );
}

/** A number box that keeps what's being typed ("2.") until it's a number. */
function NumInput({ label, value, decimal, onChange }: { label: string; value?: number; decimal?: boolean; onChange: (v?: number) => void }) {
  const [text, setText] = useState(value === undefined ? '' : String(value));
  useEffect(() => {
    if (Number(text.replace(',', '.')) !== value) setText(value === undefined ? '' : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      className="wk-in"
      inputMode={decimal ? 'decimal' : 'numeric'}
      aria-label={label}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value);
        const v = Number(e.target.value.replace(',', '.'));
        onChange(e.target.value.trim() && Number.isFinite(v) ? v : undefined);
      }}
    />
  );
}

/** "25" is 25 minutes; "1:30" is a minute and a half; "1:02:00" is an hour and two minutes. */
export function parseTime(s: string): number | undefined {
  const parts = s.trim().split(':').map((p) => Number(p));
  if (!s.trim() || parts.some((p) => !Number.isFinite(p) || p < 0)) return undefined;
  if (parts.length === 1) return Math.round(parts[0] * 60);
  return Math.round(parts.reduce((t, p) => t * 60 + p, 0));
}

/** A time split into hours (optional), minutes and seconds, as boxes for the parts. */
export function timeParts(seconds: number | undefined, hours: boolean): [string, string, string] {
  if (seconds === undefined) return ['', '', ''];
  const s = Math.max(0, Math.round(seconds));
  const h = hours ? Math.floor(s / 3600) : 0;
  const m = Math.floor((s - h * 3600) / 60);
  return [h ? String(h) : '', h ? String(m).padStart(2, '0') : String(m), String(s % 60).padStart(2, '0')];
}

/** The time the boxes add up to; none while they're all empty. */
export function partsTime(p: string[]): number | undefined {
  if (p.every((x) => !x.trim())) return undefined;
  return Number(p[0] || 0) * 3600 + Number(p[1] || 0) * 60 + Number(p[2] || 0);
}

/**
 * A time as separate number boxes (hours, minutes, seconds), since a phone's number pad has no colon.
 * Two digits of minutes move on to the seconds (one of hours, on to the minutes).
 */
function TimeInput({ label, seconds, hours = false, hint, onChange }: { label: string; seconds?: number; hours?: boolean; hint?: number; onChange: (v?: number) => void }) {
  const [parts, setParts] = useState(() => timeParts(seconds, hours));
  const boxes = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  useEffect(() => {
    if (partsTime(parts) !== seconds) setParts(timeParts(seconds, hours));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);
  const ghost = timeParts(hint, hours);
  const names = ['hours', 'minutes', 'seconds'];
  const box = (i: number, max: number, unit: string) => (
    <input
      ref={boxes[i]}
      className="wk-in dur-in"
      inputMode="numeric"
      pattern="[0-9]*"
      aria-label={`${label} ${names[i]}`}
      placeholder={hint ? ghost[i] || '0' : unit}
      value={parts[i]}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const v = e.target.value.replace(/\D/g, '').slice(0, max);
        const next = [...parts] as [string, string, string];
        next[i] = v;
        setParts(next);
        onChange(partsTime(next));
        if (v.length === max && i < 2) boxes[i + 1].current?.focus();
      }}
    />
  );
  return (
    <span className="dur" role="group" aria-label={label}>
      {hours && (
        <>
          {box(0, 1, 'h')}
          <span className="dur-sep">:</span>
        </>
      )}
      {box(1, 2, 'min')}
      <span className="dur-sep">:</span>
      {box(2, 2, 'sec')}
    </span>
  );
}

const KIND_LABELS: Record<Kind, string> = { weight: 'Weight × reps', reps: 'Reps', time: 'Time', cardio: 'Distance & time' };

/** Find an exercise by name, grouped by where it's done in the gym; or make a new one. */
function ExercisePicker({
  settings,
  onPick,
  onNew,
  onClose,
}: {
  settings: TrainingSettings;
  onPick: (e: Exercise) => void;
  onNew: (e: Exercise) => void;
  onClose?: () => void;
}) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<Kind>('weight');
  const [station, setStation] = useState('dumbbells');
  const all = useMemo(() => allExercises(settings), [settings]);
  const needle = q.trim().toLowerCase();
  const found = all.filter((e) => !needle || e.name.toLowerCase().includes(needle));
  const exact = all.some((e) => e.name.toLowerCase() === needle);

  return (
    <div className="picker">
      <div className="picker-head">
        <input className="picker-q" value={q} placeholder="Exercise" aria-label="Find an exercise" autoFocus onChange={(e) => setQ(e.target.value)} />
        {onClose && (
          <button className="link" onClick={onClose}>
            Close
          </button>
        )}
      </div>
      <div className="picker-list">
        {STATIONS.map((s) => {
          const list = found.filter((e) => e.station === s.id);
          return list.length ? (
            <div key={s.id} className="picker-group">
              <div className="picker-station">{s.name}</div>
              {list.map((e) => (
                <button key={e.id} className="picker-item" onClick={() => onPick(e)}>
                  <ExercisePicture exercise={e} className="picker-pic" />
                  <span>{e.name}</span>
                </button>
              ))}
            </div>
          ) : null;
        })}
      </div>
      {needle && !exact && (
        <div className="picker-new">
          <div className="picker-new-name">“{q.trim()}”</div>
          <select aria-label="What it records" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            {(Object.keys(KIND_LABELS) as Kind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
          <select aria-label="Where" value={station} onChange={(e) => setStation(e.target.value)}>
            {STATIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button className="button" onClick={() => onNew({ id: `my-${crypto.randomUUID().slice(0, 8)}`, name: q.trim(), kind, station })}>
            Add
          </button>
        </div>
      )}
    </div>
  );
}
