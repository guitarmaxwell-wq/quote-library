import type { ReactNode } from 'react';
import { addDays, dateOf, dayOf } from '../journal/days';
import { navigate } from '../lib/router';
import { STATIONS, clock, inWeek, minutesOf, stationsUsed, streak, weekDays, weekStart, type TrainingSettings, type Workout } from './training';

/** Line drawings of each part of the gym, in a 120 × 90 box. */
const DRAWINGS: Record<string, ReactNode> = {
  rack: (
    <>
      <path d="M32 8v74M88 8v74M22 82h20M78 82h20M32 8h56" />
      <path d="M32 36h6v-5M88 36h-6v-5" />
      <path d="M6 32h108" strokeWidth="3" />
      <rect x="12" y="20" width="7" height="24" rx="1.5" />
      <rect x="101" y="20" width="7" height="24" rx="1.5" />
      <rect x="20" y="24" width="5" height="16" rx="1" />
      <rect x="95" y="24" width="5" height="16" rx="1" />
    </>
  ),
  bench: (
    <>
      <rect x="18" y="44" width="84" height="10" rx="4" />
      <path d="M30 54v26M90 54v26M22 80h16M82 80h16M60 54v10" />
      <path d="M8 22h104" strokeWidth="3" />
      <path d="M20 18v-6M100 18v-6M20 26v6M100 26v6M28 22v-8M28 22v8M92 22v-8M92 22v8" />
    </>
  ),
  dumbbells: (
    <>
      <path d="M10 30h100M10 56h100M16 30v52M104 30v52M10 82h100" />
      {[22, 50, 78].map((x) => (
        <g key={x}>
          <rect x={x} y="20" width="6" height="10" rx="1" />
          <rect x={x + 14} y="20" width="6" height="10" rx="1" />
          <path d={`M${x + 6} 25h8`} strokeWidth="2.5" />
          <rect x={x} y="44" width="6" height="12" rx="1" />
          <rect x={x + 14} y="44" width="6" height="12" rx="1" />
          <path d={`M${x + 6} 50h8`} strokeWidth="2.5" />
        </g>
      ))}
    </>
  ),
  cable: (
    <>
      <path d="M24 6v78M96 6v78M24 6h72M14 84h92" />
      <circle cx="60" cy="14" r="5" />
      <path d="M60 19v20M54 46h12" />
      <rect x="48" y="54" width="24" height="26" rx="1" />
      <path d="M48 60h24M48 66h24M48 72h24M60 54v-15" />
    </>
  ),
  pullup: (
    <>
      <path d="M20 84V14M100 84V14M12 84h16M92 84h16" />
      <path d="M14 18h92" strokeWidth="3" />
      <path d="M44 18c-4 10-4 20 0 30M76 18c4 10 4 20 0 30" strokeDasharray="2 4" />
    </>
  ),
  kettlebell: (
    <>
      <path d="M8 82h104" />
      {[
        [38, 1],
        [80, 0.8],
      ].map(([x, s]) => (
        <g key={x} transform={`translate(${x} ${82 - 46 * s}) scale(${s})`}>
          <path d="M-12 14c0-12 5-14 12-14s12 2 12 14" strokeWidth="3.5" />
          <path d="M-18 46c-6-4-8-10-8-16 0-11 11-18 26-18s26 7 26 18c0 6-2 12-8 16z" />
        </g>
      ))}
    </>
  ),
  mat: (
    <>
      <path d="M8 74l70-20 34 10-70 20z" />
      <path d="M78 54v-8l34 10v8" />
      <ellipse cx="30" cy="42" rx="16" ry="16" />
      <ellipse cx="30" cy="42" rx="9" ry="9" />
      <path d="M30 26h40v32" />
    </>
  ),
  treadmill: (
    <>
      <path d="M8 80l78-14 22 4-78 14z" />
      <path d="M86 66L94 18M90 18h20v10h-18" />
      <path d="M94 34l-22 6" />
      <circle cx="18" cy="80" r="3" />
      <circle cx="98" cy="69" r="3" />
    </>
  ),
  bike: (
    <>
      <path d="M20 84h80M34 84l18-44M86 84l-12-40" />
      <path d="M44 32h18" strokeWidth="3" />
      <path d="M74 44l10-22h12" />
      <circle cx="58" cy="62" r="14" />
      <circle cx="58" cy="62" r="2" />
      <path d="M58 62l8 10M58 62l-8-10" />
    </>
  ),
  rower: (
    <>
      <path d="M10 70h88" strokeWidth="2.5" />
      <path d="M14 70v12M94 70v12" />
      <circle cx="98" cy="54" r="14" />
      <circle cx="98" cy="54" r="5" />
      <rect x="34" y="62" width="18" height="6" rx="2" />
      <path d="M84 50H70l-4 6M70 50h-6" />
    </>
  ),
  outdoors: (
    <>
      <circle cx="92" cy="20" r="8" />
      <path d="M2 84c30-18 46-24 62-24s40 8 54 18" />
      <path d="M30 64V38" />
      <path d="M30 18l-14 24h28zM30 30l-12 18h24z" />
      <path d="M60 84c4-8 10-14 18-18" strokeDasharray="3 4" />
    </>
  ),
};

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

/** One week at the gym: what I mean to use, ticked off as I use it, and the days I trained. */
export function GymWeek({ start, workouts, settings, onPlan, onGoal, onUnit, onRest }: Props) {
  const thisWeek = weekStart(dayOf());
  const week = inWeek(workouts, start);
  const used = stationsUsed(week, settings);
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

      <div className="gym" role="group" aria-label="The gym">
        {STATIONS.map((s) => {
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
                {DRAWINGS[s.id]}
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
                    {w.name || 'Workout'} · {minutesOf(w)} min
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
