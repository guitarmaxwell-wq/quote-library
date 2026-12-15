import { useState } from 'react';
import { ConfirmButton } from '../components/ConfirmButton';
import { SignIn } from '../components/SignIn';
import { dayOf, isDay, longDate } from '../journal/days';
import { navigate, useHashRoute } from '../lib/router';
import { supabase, useSession } from '../lib/supabase';
import { THEME_LABELS, useTheme } from '../lib/theme';
import { GymWeek } from './Gym';
import { ExerciseView, ProgressList } from './Progress';
import { useRunning, useTraining } from './store';
import {
  exerciseOf,
  finishWorkout,
  inWeek,
  isActivity,
  logWorkout,
  minutesOf,
  personalBests,
  routineFrom,
  setText,
  startWorkout,
  stationName,
  weekStart,
  type Routine,
  type TrainingSettings,
  type Workout,
} from './training';
import { BestMarks, WorkoutEditor } from './Workout';

/** Signed in (or no account configured): the training log. Signed out: the sign-in page. */
export default function TrainApp() {
  const { session, linkError } = useSession();
  if (supabase && session === undefined) return <p className="empty">Opening the log…</p>;
  if (supabase && !session) return <SignIn linkError={linkError} title="The Training Log" motto={null} />;
  const userId = session?.user.id ?? null;
  return <Log key={userId ?? 'local'} userId={userId} />;
}

function Log({ userId }: { userId: string | null }) {
  const { workouts, settings, state, loaded, saveWorkout, deleteWorkout, saveSettings, retry } = useTraining(userId);
  const [running, setRunning] = useRunning();
  const route = useHashRoute();
  const { theme, cycle } = useTheme();

  let page;
  let tab: 'today' | 'week' | 'progress' = 'today';
  if (route.startsWith('/w/')) {
    const w = workouts.find((x) => x.id === route.slice(3));
    page = w ? (
      <WorkoutView
        workout={w}
        workouts={workouts}
        settings={settings}
        busy={!!running}
        onEdit={() => {
          setRunning({ id: w.id, startedAt: w.startedAt, endedAt: w.endedAt, day: w.day, name: w.name, entries: w.entries, notes: w.notes, editing: true });
          navigate('/');
        }}
        onNotes={(notes) => saveWorkout({ ...w, notes })}
        onRoutine={(name) => saveSettings((s) => ({ routines: [...s.routines, routineFrom(w, name)] }))}
        onDelete={() => {
          deleteWorkout(w.id);
          history.back();
        }}
      />
    ) : (
      <p className="empty">No such workout.</p>
    );
  } else if (route.startsWith('/r/')) {
    const r = settings.routines.find((x) => x.id === route.slice(3));
    page = r ? (
      <RoutineView
        routine={r}
        settings={settings}
        onChange={(next) => saveSettings((s) => ({ routines: s.routines.map((x) => (x.id === r.id ? next : x)) }))}
        onDelete={() => {
          saveSettings((s) => ({ routines: s.routines.filter((x) => x.id !== r.id) }));
          navigate('/');
        }}
      />
    ) : (
      <p className="empty">No such routine.</p>
    );
  } else if (route.startsWith('/week')) {
    tab = 'week';
    const d = route.slice(6);
    page = (
      <GymWeek
        start={isDay(d) ? weekStart(d) : weekStart(dayOf())}
        workouts={workouts}
        settings={settings}
        onPlan={(start, stations) => saveSettings((s) => ({ plans: { ...s.plans, [start]: stations } }))}
        onGoal={(n) => saveSettings({ weeklyGoal: n })}
        onUnit={(u) => saveSettings({ unit: u })}
        onRest={(n) => saveSettings({ restSeconds: n })}
      />
    );
  } else if (route.startsWith('/ex/')) {
    tab = 'progress';
    page = <ExerciseView id={route.slice(4)} workouts={workouts} settings={settings} />;
  } else if (route.startsWith('/progress')) {
    tab = 'progress';
    page = (
      <>
        <h1 className="page-title">Progress</h1>
        <ProgressList workouts={workouts} settings={settings} />
      </>
    );
  } else {
    const week = inWeek(workouts, weekStart(dayOf())).length;
    page = (
      <>
        <div className="masthead">
          <a className="home-link" href="/home/">Home</a>
          <button className="edition-toggle" onClick={cycle}>
            {THEME_LABELS[theme]}
          </button>
          <h1 className="masthead-title">The Training Log</h1>
          <div className="dateline">
            <span>Vol. I</span>
            <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
            <span>
              {week} of {settings.weeklyGoal} this week
            </span>
          </div>
        </div>
        {running ? (
          <WorkoutEditor
            running={running}
            workouts={workouts}
            settings={settings}
            onChange={setRunning}
            onFinish={() => {
              const w = finishWorkout(running);
              saveWorkout(w);
              setRunning(null);
              navigate(`/w/${w.id}`);
            }}
            onDiscard={() => setRunning(null)}
            onNewExercise={(e) => saveSettings((s) => ({ exercises: [...s.exercises, e] }))}
          />
        ) : (
          <Today workouts={workouts} settings={settings} onStart={(r) => setRunning(startWorkout(workouts, r, settings))} onLog={() => setRunning(logWorkout())} />
        )}
      </>
    );
  }

  return (
    <>
      <main className="page train">{loaded ? page : <p className="empty">Fetching your workouts…</p>}</main>
      {(state === 'saving' || state === 'offline') && (
        <div className={state === 'saving' ? 'tag-status quiet' : 'tag-status error'} role="status">
          {state === 'saving' ? (
            <span>Saving…</span>
          ) : (
            <>
              <span>Can't reach your account. Changes are kept on this device until they can be saved.</span>
              <span className="tag-status-actions">
                <button className="link" onClick={() => void retry()}>
                  Retry
                </button>
              </span>
            </>
          )}
        </div>
      )}
      <nav className="tabbar" aria-label="Main">
        <a href="#/" className={tab === 'today' ? 'active' : ''}>
          {running ? 'Workout' : 'Today'}
        </a>
        <a href="#/week" className={tab === 'week' ? 'active' : ''}>
          Week
        </a>
        <a href="#/progress" className={tab === 'progress' ? 'active' : ''}>
          Progress
        </a>
      </nav>
    </>
  );
}

/** Start a workout from a routine or from nothing; below, the latest workouts. */
function Today({ workouts, settings, onStart, onLog }: { workouts: Workout[]; settings: TrainingSettings; onStart: (r?: Routine) => void; onLog: () => void }) {
  return (
    <div className="today">
      <div className="routines">
        {settings.routines.map((r) => (
          <div key={r.id} className="routine">
            <button className="routine-start" onClick={() => onStart(r)}>
              <span className="routine-name">{r.name}</span>
              <span className="routine-items">{r.items.map((it) => exerciseOf(it.exerciseId, settings).name).join(' · ')}</span>
            </button>
            <button className="link routine-edit" onClick={() => navigate(`/r/${r.id}`)}>
              Edit
            </button>
          </div>
        ))}
        <button className="button" onClick={() => onStart()}>
          {settings.routines.length ? 'Empty workout' : 'Start a workout'}
        </button>
        <button className="button secondary" onClick={onLog}>
          Log a workout
        </button>
      </div>

      {workouts.length > 0 && (
        <section className="recent">
          <h2 className="section-title">Lately</h2>
          <ul>
            {workouts.slice(0, 12).map((w) => (
              <li key={w.id}>
                <button className="recent-row" onClick={() => navigate(`/w/${w.id}`)}>
                  <span className="recent-day">{dateLabel(w.day)}</span>
                  <span className="recent-name">{w.name || w.entries.map((e) => exerciseOf(e.exerciseId, settings).name).join(', ')}</span>
                  <span className="recent-min">
                    {personalBests(workouts, w, settings).some((b) => b.length) && <span className="pb-star" aria-label="Personal best">★ </span>}
                    {minutesOf(w)} min
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const dateLabel = (day: string) =>
  day === dayOf() ? 'Today' : new Date(`${day}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

interface ViewProps {
  workout: Workout;
  workouts: Workout[];
  settings: TrainingSettings;
  /** Another workout is in progress, so this one can't be opened for editing. */
  busy: boolean;
  onEdit: () => void;
  onNotes: (notes: string) => void;
  onRoutine: (name: string) => void;
  onDelete: () => void;
}

/** A finished workout: every set, notes, and making it a routine. */
function WorkoutView({ workout: w, workouts, settings, busy, onEdit, onNotes, onRoutine, onDelete }: ViewProps) {
  const bests = personalBests(workouts, w, settings);
  const [notes, setNotes] = useState(w.notes);
  const [naming, setNaming] = useState<string | null>(null);
  const saved = settings.routines.some((r) => r.name === (naming ?? w.name) && w.name);
  return (
    <div className="wview">
      <button className="link back" onClick={() => history.back()}>
        ‹ Back
      </button>
      <h1 className="page-title">{w.name || 'Workout'}</h1>
      <p className="wview-meta">
        {longDate(w.day)} · {minutesOf(w)} min
      </p>
      {w.entries.map((e, i) => {
        const ex = exerciseOf(e.exerciseId, settings);
        return (
          <section key={i} className="wview-ex">
            <button className="wview-ex-name" onClick={() => navigate(`/ex/${ex.id}`)}>
              {ex.name}
            </button>
            <span className="wview-station">{stationName(ex.station)}</span>
            <ol className="wview-sets">
              {e.sets.map((s, k) => (
                <li key={k} className={bests[i]?.some((b) => b.set === k) ? 'is-pb' : undefined}>
                  {setText(s, ex.kind, settings.unit, true)}
                  {ex.kind === 'weight' && s.weight ? <span className="unit"> {settings.unit}</span> : null}
                  {bests[i]?.some((b) => b.set === k) && <span className="pb-star"> ★</span>}
                </li>
              ))}
            </ol>
            <BestMarks bests={(bests[i] ?? []).map((b) => ({ label: b.set === undefined ? b.label : `${b.label}: ${setText(e.sets[b.set], ex.kind, settings.unit)}${ex.kind === 'weight' && e.sets[b.set].weight ? ` ${settings.unit}` : ''}` }))} />
          </section>
        );
      })}
      <label className="field wview-notes">
        <span>Notes</span>
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== w.notes && onNotes(notes)} />
      </label>
      <div className="wview-actions">
        {naming === null ? (
          !saved && (
            <button className="button secondary" onClick={() => setNaming(w.name)}>
              Save as routine
            </button>
          )
        ) : (
          <span className="wview-naming">
            <input value={naming} placeholder="Routine name" aria-label="Routine name" autoFocus onChange={(e) => setNaming(e.target.value)} />
            <button
              className="button"
              disabled={!naming.trim()}
              onClick={() => {
                onRoutine(naming.trim());
                setNaming(null);
              }}
            >
              Save
            </button>
          </span>
        )}
        <button className="button secondary" disabled={busy} onClick={onEdit}>
          Edit
        </button>
      </div>
      <div className="remove-row">
        <ConfirmButton label="Delete workout" message="Delete this workout for good?" confirmLabel="Delete" danger onConfirm={onDelete} />
      </div>
    </div>
  );
}

/** A routine: its name, and how many sets of each exercise. */
function RoutineView({
  routine: r,
  settings,
  onChange,
  onDelete,
}: {
  routine: Routine;
  settings: TrainingSettings;
  onChange: (r: Routine) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(r.name);
  const setItems = (items: Routine['items']) => onChange({ ...r, items });
  return (
    <div className="rview">
      <button className="link back" onClick={() => navigate('/')}>
        ‹ Today
      </button>
      <input className="rview-name" value={name} aria-label="Routine name" onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== r.name && onChange({ ...r, name: name.trim() })} />
      <ol className="rview-items">
        {r.items.map((it, i) => (
          <li key={i}>
            <span className="rview-ex">{exerciseOf(it.exerciseId, settings).name}</span>
            {isActivity(exerciseOf(it.exerciseId, settings)) ? <span className="rview-sets" /> : <span className="rview-sets">
              <button className="chip" aria-label="One set fewer" disabled={it.sets <= 1} onClick={() => setItems(r.items.map((x, k) => (k === i ? { ...x, sets: x.sets - 1 } : x)))}>
                −
              </button>
              <span>{it.sets} sets</span>
              <button className="chip" aria-label="One set more" onClick={() => setItems(r.items.map((x, k) => (k === i ? { ...x, sets: x.sets + 1 } : x)))}>
                +
              </button>
            </span>}
            <span className="rview-move">
              <button className="link" aria-label="Move up" disabled={i === 0} onClick={() => setItems(swap(r.items, i, i - 1))}>
                ↑
              </button>
              <button className="link" aria-label="Remove" onClick={() => setItems(r.items.filter((_, k) => k !== i))}>
                ×
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div className="remove-row">
        <ConfirmButton label="Delete routine" message="Delete this routine? Workouts already logged stay." confirmLabel="Delete" danger onConfirm={onDelete} />
      </div>
    </div>
  );
}

function swap<T>(a: T[], i: number, j: number): T[] {
  const out = [...a];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
