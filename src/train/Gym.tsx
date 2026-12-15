import { addDays, dateOf, dayOf } from '../journal/days';
import { navigate } from '../lib/router';
import { pictureArt } from './pictures';
import { TYPES, clock, inWeek, minutesOf, streak, typesUsed, weekDays, weekStart, workoutTitle, type TrainingSettings, type Workout } from './training';

interface Props {
  start: string;
  workouts: Workout[];
  settings: TrainingSettings;
  onPlan: (start: string, stations: string[]) => void;
  onGoal: (n: number) => void;
  onUnit: (u: 'lb' | 'kg') => void;
  onRest: (seconds: number) => void;
}

const fmt = (day: string, opts: Intl.DateTimeFormatOptions) => dateOf(day).toLocaleDateString('en-US', opts);

/** One week: the kinds of workout I mean to do, ticked off as I do them, and the days I trained. */
export function GymWeek({ start, workouts, settings, onPlan, onGoal, onUnit, onRest }: Props) {
  const thisWeek = weekStart(dayOf());
  const week = inWeek(workouts, start);
  const used = typesUsed(week, settings);
  const plan = settings.plans[start] ?? [];
  const editable = start >= thisWeek;
  const goal = settings.weeklyGoal;
  const run = streak(workouts, goal);
  const go = (s: string) => location.replace(`#/week/${s}`);

  return (
    <div className="gymweek">
      <div className="gw-head">
        <button className="day-step" aria-label="Previous week" onClick={() => go(addDays(start, -7))}>
          ‹
        </button>
        <h1 className="page-title">{start === thisWeek ? 'This week' : `Week of ${fmt(start, { month: 'long', day: 'numeric' })}`}</h1>
        <button className="day-step" aria-label="Next week" disabled={start >= thisWeek} onClick={() => go(addDays(start, 7))}>
          ›
        </button>
      </div>

      <div className="gw-goal">
        <span className="gw-pips" aria-label={`${week.length} of ${goal} workouts`}>
          {Array.from({ length: Math.max(goal, week.length) }, (_, i) => (
            <span key={i} className={i < week.length ? 'pip on' : 'pip'} />
          ))}
        </span>
        <span>
          {week.length} of {goal}
        </span>
        {run > 1 && <span className="gw-streak">{run} weeks running</span>}
      </div>

      <div className="gym" role="group" aria-label="This week's workouts">
        {TYPES.map((s) => {
          const planned = plan.includes(s.id);
          const done = used.has(s.id);
          const state = done ? 'done' : planned ? 'planned' : 'idle';
          return (
            <button
              key={s.id}
              className={`station ${state}`}
              role="checkbox"
              aria-checked={done ? true : planned ? 'mixed' : false}
              aria-label={`${s.name}${done ? ', done' : planned ? ', planned' : ''}`}
              disabled={!editable}
              onClick={() => onPlan(start, planned ? plan.filter((x) => x !== s.id) : [...plan, s.id])}
            >
              <svg viewBox="0 0 120 90" className="station-art" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {pictureArt(s.picture)}
              </svg>
              <span className="station-foot">
                {(planned || done) && <span className="station-box" aria-hidden>{done ? '✓' : ''}</span>}
                <span className="station-name">{s.name}</span>
              </span>
            </button>
          );
        })}
      </div>

      <ol className="gw-days">
        {weekDays(start).map((d) => {
          const list = week.filter((w) => w.day === d);
          const future = d > dayOf();
          return (
            <li key={d} className={future ? 'future' : list.length ? 'trained' : ''}>
              <span className="gw-day">{fmt(d, { weekday: 'short' })}</span>
              <span className="gw-date">{fmt(d, { day: 'numeric' })}</span>
              <span className="gw-what">
                {list.map((w) => (
                  <button key={w.id} className="link" onClick={() => navigate(`/w/${w.id}`)}>
                    {workoutTitle(w, settings)} · {minutesOf(w)} min
                  </button>
                ))}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="gw-settings">
        <span className="gw-setting">
          Goal
          <button className="chip" aria-label="Fewer a week" disabled={goal <= 1} onClick={() => onGoal(goal - 1)}>
            −
          </button>
          <span>{goal} a week</span>
          <button className="chip" aria-label="More a week" disabled={goal >= 14} onClick={() => onGoal(goal + 1)}>
            +
          </button>
        </span>
        <span className="gw-setting">
          Rest
          <button className="chip" aria-label="Shorter rest" disabled={settings.restSeconds <= 0} onClick={() => onRest(Math.max(0, settings.restSeconds - 15))}>
            −
          </button>
          <span>{settings.restSeconds ? clock(settings.restSeconds) : 'Off'}</span>
          <button className="chip" aria-label="Longer rest" disabled={settings.restSeconds >= 600} onClick={() => onRest(Math.min(600, settings.restSeconds + 15))}>
            +
          </button>
        </span>
        <span className="gw-setting">
          {(['lb', 'kg'] as const).map((u) => (
            <button key={u} className={settings.unit === u ? 'chip on' : 'chip'} onClick={() => onUnit(u)}>
              {u}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}
