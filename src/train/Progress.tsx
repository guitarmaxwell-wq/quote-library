import { dateOf, longDate } from '../journal/days';
import { ExercisePicture } from './pictures';
import { navigate } from '../lib/router';
import { SCORE_LABEL, clock, exerciseOf, history, isActivity, minutesOf, paceOf, records, setScore, setText, stationName, type Exercise, type Kind, type SetEntry, type TrainingSettings, type Workout } from './training';

const short = (day: string) => dateOf(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function scoreText(v: number, kind: Kind, unit: 'lb' | 'kg') {
  if (kind === 'weight') return `${v} ${unit}`;
  if (kind === 'time') return clock(v);
  if (kind === 'cardio') return `${Math.round(v * 10) / 10} ${unit === 'lb' ? 'mi' : 'km'}`;
  return `${v} ${v === 1 ? 'rep' : 'reps'}`;
}

/** The last session in a few words (its time is on the right): a run's distance and pace; for sets, how many and the best. */
function lastText(sets: SetEntry[], ex: Exercise, unit: 'lb' | 'kg') {
  if (!sets.length) return '';
  if (isActivity(ex)) {
    const dist = unit === 'lb' ? 'mi' : 'km';
    const x = sets[0];
    return [x.distance ? `${x.distance} ${dist}` : '', paceOf(x) ? `${clock(paceOf(x)!)} /${dist}` : ''].filter(Boolean).join(' · ');
  }
  const top = sets.reduce((a, b) => (setScore(b, ex.kind) > setScore(a, ex.kind) ? b : a));
  const best = setText(top, ex.kind, unit) + (ex.kind === 'weight' && top.weight ? ` ${unit}` : ex.kind === 'reps' ? ' reps' : '');
  return sets.length === 1 ? best : `${sets.length} sets, best ${best}`;
}

/** Every exercise I've done, most recent first, with where it stands. */
export function ProgressList({ workouts, settings }: { workouts: Workout[]; settings: TrainingSettings }) {
  const seen = new Map<string, string>();
  for (const w of workouts) for (const e of w.entries) if (!seen.has(e.exerciseId)) seen.set(e.exerciseId, w.day);
  if (!seen.size) return <p className="empty">Nothing logged yet.</p>;
  return (
    <ul className="prog-list">
      {[...seen].map(([id, day]) => {
        const ex = exerciseOf(id, settings);
        const h = history(workouts, ex);
        const last = h[h.length - 1];
        // How long the last session took: the activity's own time, or for sets, the workout's.
        const w = workouts.find((x) => x.id === last?.workoutId);
        const secs = isActivity(ex) ? last?.sets[0]?.seconds : undefined;
        const time = secs ? clock(secs) : w && !isActivity(ex) ? `${minutesOf(w)} min` : '';
        const sub = lastText(last?.sets ?? [], ex, settings.unit);
        return (
          <li key={id}>
            <button className="prog-row" onClick={() => navigate(`/ex/${id}`)}>
              <span className="prog-name">{ex.name}</span>
              <Spark values={h.map((x) => x.score)} />
              <span className="prog-best">{time}</span>
              <span className="prog-meta">{[short(day), sub].filter(Boolean).join(' · ')}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="spark" />;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pts = values.slice(-12).map((v, i, a) => `${(i / (a.length - 1)) * 60},${18 - ((v - min) / (max - min || 1)) * 16}`);
  return (
    <svg className="spark" viewBox="0 0 60 20" aria-hidden>
      <polyline points={pts.join(' ')} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

/** One exercise: its best set each time, charted, with records and every session. */
export function ExerciseView({ id, workouts, settings }: { id: string; workouts: Workout[]; settings: TrainingSettings }) {
  const ex = exerciseOf(id, settings);
  const h = history(workouts, ex);
  const prs = records(workouts, ex);
  return (
    <div className="exview">
      <button className="link back" onClick={() => navigate('/progress')}>
        ‹ Progress
      </button>
      <h1 className="page-title">{ex.name}</h1>
      <p className="exview-meta">{stationName(ex.station)}</p>
      <ExercisePicture exercise={ex} className="exview-pic" />
      {h.length > 1 && <Chart points={h.map((x) => ({ day: x.day, v: x.score }))} kind={ex.kind} unit={settings.unit} />}
      {prs.length > 0 && (
        <dl className="prs">
          {prs.map((r) => (
            <div key={r.label} className="pr">
              <dt>{r.label}</dt>
              <dd>
                {r.label === 'Estimated max' ? `${setScore(r.set, 'weight')} ${settings.unit}` : setText(r.set, ex.kind, settings.unit)}
                {ex.kind === 'weight' && r.label === 'Heaviest' ? ` ${settings.unit}` : ''}
                {r.label === 'Estimated max' && <span className="pr-day">from {setText(r.set, ex.kind, settings.unit)}</span>}
                <span className="pr-day">{short(r.day)}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <ol className="exview-history">
        {[...h].reverse().map((x) => (
          <li key={x.workoutId}>
            <button className="exview-session" onClick={() => navigate(`/w/${x.workoutId}`)}>
              <span className="exview-day">{longDate(x.day)}</span>
              <span className="exview-sets">{x.sets.map((s) => setText(s, ex.kind, settings.unit)).join(', ')}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Chart({ points, kind, unit }: { points: { day: string; v: number }[]; kind: Kind; unit: 'lb' | 'kg' }) {
  const W = 320;
  const H = 150;
  const pad = { l: 8, r: 8, t: 22, b: 20 };
  const vs = points.map((p) => p.v);
  const max = Math.max(...vs);
  const min = Math.min(...vs);
  const span = max - min || 1;
  const t0 = dateOf(points[0].day).getTime();
  const t1 = dateOf(points[points.length - 1].day).getTime();
  const x = (day: string) => pad.l + ((dateOf(day).getTime() - t0) / (t1 - t0 || 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / span) * (H - pad.t - pad.b);
  const best = points.reduce((a, b) => (b.v > a.v ? b : a));
  const last = points[points.length - 1];
  return (
    <figure className="chart">
      <figcaption>{SCORE_LABEL[kind]}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${SCORE_LABEL[kind]} over time, best ${scoreText(best.v, kind, unit)}`}>
        <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} className="chart-axis" />
        <polyline className="chart-line" points={points.map((p) => `${x(p.day)},${y(p.v)}`).join(' ')} />
        {points.map((p, i) => (
          <circle key={i} className={p === best ? 'chart-dot best' : 'chart-dot'} cx={x(p.day)} cy={y(p.v)} r={p === best ? 4 : 2.5} />
        ))}
        <text className="chart-label" x={Math.min(Math.max(x(best.day), 30), W - 30)} y={y(best.v) - 8} textAnchor="middle">
          {scoreText(best.v, kind, unit)}
        </text>
        <text className="chart-tick" x={pad.l} y={H - 4}>
          {short(points[0].day)}
        </text>
        <text className="chart-tick" x={W - pad.r} y={H - 4} textAnchor="end">
          {short(last.day)}
        </text>
      </svg>
    </figure>
  );
}
