import { useEffect, useMemo, useState } from 'react';
import { ConfirmButton } from '../components/ConfirmButton';
import {
  STATIONS,
  allExercises,
  clock,
  exerciseOf,
  lastSets,
  prefill,
  setText,
  stationName,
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

/** A workout in progress: each exercise and its sets, ticked off as they're done. */
export function WorkoutEditor({ running: r, workouts, settings, onChange, onFinish, onDiscard, onNewExercise }: Props) {
  const [picking, setPicking] = useState(r.entries.length === 0);
  const now = useNow(!r.editing);
  const doneSets = r.entries.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);

  const setEntry = (i: number, sets: SetEntry[]) => onChange({ ...r, entries: r.entries.map((e, k) => (k === i ? { ...e, sets } : e)) });

  return (
    <div className="wk">
      <div className="wk-head">
        <input className="wk-name" value={r.name} placeholder="Workout" aria-label="Workout name" onChange={(e) => onChange({ ...r, name: e.target.value })} />
        {!r.editing && <span className="wk-clock">{clock((now - Date.parse(r.startedAt)) / 1000)}</span>}
      </div>

      {r.entries.map((e, i) => {
        const ex = exerciseOf(e.exerciseId, settings);
        const last = lastSets(workouts.filter((w) => w.id !== r.id), ex.id);
        return (
          <section key={`${e.exerciseId}-${i}`} className="wk-ex">
            <header className="wk-ex-head">
              <span className="wk-ex-name">{ex.name}</span>
              <span className="wk-ex-station">{stationName(ex.station)}</span>
              <button className="wk-x" aria-label={`Remove ${ex.name}`} onClick={() => onChange({ ...r, entries: r.entries.filter((_, k) => k !== i) })}>
                ×
              </button>
            </header>
            <div className={`wk-sets kind-${ex.kind}`}>
              <div className="wk-row wk-labels">
                <span>Set</span>
                <span>Last</span>
                <SetLabels kind={ex.kind} unit={settings.unit} />
                <span aria-hidden>✓</span>
              </div>
              {e.sets.map((s, k) => (
                <SetRow
                  key={k}
                  n={k + 1}
                  set={s}
                  kind={ex.kind}
                  last={last[k] ? setText(last[k], ex.kind, settings.unit) : ''}
                  onChange={(next) => {
                    // Ticking a set off carries its numbers down to the empty sets after it.
                    const { done: _d, ...nums } = next;
                    const empty = (x: SetEntry) => x.reps === undefined && x.weight === undefined && x.distance === undefined && x.seconds === undefined;
                    const carry = next.done && !s.done;
                    setEntry(i, e.sets.map((x, j) => (j === k ? next : carry && j > k && !x.done && empty(x) ? { ...nums, done: false } : x)));
                  }}
                  onRemove={e.sets.length > 1 ? () => setEntry(i, e.sets.filter((_, j) => j !== k)) : undefined}
                />
              ))}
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
          </section>
        );
      })}

      {picking ? (
        <ExercisePicker
          settings={settings}
          onPick={(ex) => {
            onChange({ ...r, entries: [...r.entries, { exerciseId: ex.id, sets: prefill(workouts, ex.id) }] });
            setPicking(false);
          }}
          onNew={(ex) => {
            onNewExercise(ex);
            onChange({ ...r, entries: [...r.entries, { exerciseId: ex.id, sets: prefill(workouts, ex.id) }] });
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
        <button className="button" disabled={!doneSets} onClick={onFinish}>
          {r.editing ? 'Save' : 'Finish'}
        </button>
        <ConfirmButton
          label={r.editing ? 'Cancel' : 'Discard'}
          message={r.editing ? 'Leave without saving these changes?' : 'Throw this workout away?'}
          confirmLabel={r.editing ? 'Leave' : 'Discard'}
          danger={!r.editing}
          onConfirm={onDiscard}
        />
      </div>
    </div>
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
        </>
      );
  }
}

interface RowProps {
  n: number;
  set: SetEntry;
  kind: Kind;
  last: string;
  onChange: (s: SetEntry) => void;
  onRemove?: () => void;
}

function SetRow({ n, set, kind, last, onChange, onRemove }: RowProps) {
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
        </>
      )}
      <label className="wk-check">
        <input type="checkbox" checked={set.done} aria-label={`Set ${n} done`} onChange={(e) => onChange({ ...set, done: e.target.checked })} />
        <span aria-hidden />
      </label>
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

function TimeInput({ label, seconds, onChange }: { label: string; seconds?: number; onChange: (v?: number) => void }) {
  const [text, setText] = useState(seconds === undefined ? '' : clock(seconds));
  useEffect(() => {
    if (parseTime(text) !== seconds) setText(seconds === undefined ? '' : clock(seconds));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);
  return (
    <input
      className="wk-in"
      inputMode="decimal"
      placeholder="m:ss"
      aria-label={label}
      value={text}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseTime(e.target.value));
      }}
    />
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
                  {e.name}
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
