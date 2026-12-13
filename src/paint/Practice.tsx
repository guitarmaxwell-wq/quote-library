import { useMemo } from 'react';
import { navigate } from '../lib/router';
import { dayOf, longDate } from '../journal/days';
import { usePhoto } from './images';
import type { Painting } from './paintings';
import { progress, stepIndex, stepStates, type Path, type StepState } from './trees';

const MARK: Record<StepState, string> = { done: '●', next: '◐', open: '○', locked: '·' };

/**
 * The week's rotation (from the research): one path a day, switching between them rather than
 * spending weeks on one. Sunday is for rest and looking back.
 */
export function pathsForDay(date: Date): string[] {
  const week = Math.floor(date.getTime() / (7 * 86_400_000));
  switch (date.getDay()) {
    case 1: return ['value', 'edges'];
    case 2: return ['landscape'];
    case 3: return ['drawing'];
    case 4: return ['colour'];
    case 5: return week % 2 ? ['people'] : ['stilllife'];
    case 6: return ['composition'];
    default: return [];
  }
}

/** Today's painting: the next step on today's path (the first of them that has one). */
function Today({ paths, done }: { paths: Path[]; done: Record<string, string> }) {
  const ids = pathsForDay(new Date());
  if (!ids.length) return <p className="today-rest">Sunday · Rest</p>;
  for (const id of ids) {
    const path = paths.find((p) => p.id === id);
    if (!path) continue;
    const states = stepStates(path, done);
    const next = path.steps.find((s) => states.get(s.id) === 'next');
    if (next)
      return (
        <a className="today" href={`#/step/${next.id}`}>
          <span className="today-kicker">Today · {path.name}</span>
          <span className="today-title">{next.title}</span>
          <span className="today-paint">{next.paint}</span>
        </a>
      );
  }
  return null;
}

/** Every path, with how far along it is and the next painting to make on it. */
export function PathsView({ paths, done }: { paths: Path[]; done: Record<string, string> }) {
  const today = <Today paths={paths} done={done} />;
  const groups: [string, Path[]][] = [
    ['Skills', paths.filter((p) => p.kind === 'skill')],
    ['Subjects', paths.filter((p) => p.kind === 'subject')],
  ];
  return (
    <div className="paths">
      {today}
      {groups.map(([label, list]) =>
        list.length ? (
          <section key={label}>
            <h2 className="paths-group">{label}</h2>
            {list.map((path) => {
              const states = stepStates(path, done);
              const next = path.steps.find((s) => states.get(s.id) === 'next');
              const pct = progress(path, done);
              return (
                <a key={path.id} className="path-row" href={`#/path/${path.id}`}>
                  <span className="path-row-head">
                    <span className="path-name">{path.name}</span>
                    <span className="path-count">
                      {path.steps.filter((s) => done[s.id]).length}/{path.steps.length}
                    </span>
                  </span>
                  <span className="path-bar">
                    <span style={{ width: `${pct * 100}%` }} />
                  </span>
                  <span className="path-next">{next ? next.title : pct === 1 ? 'Complete' : 'Waiting on another path'}</span>
                </a>
              );
            })}
          </section>
        ) : null,
      )}
    </div>
  );
}

/** One path's steps in order: done, next, open or still locked. */
export function PathView({ path, done }: { path: Path; done: Record<string, string> }) {
  const states = stepStates(path, done);
  return (
    <div className="path">
      <button className="link back" onClick={() => navigate('/practice')}>
        ‹ Practice
      </button>
      <h1 className="page-title">{path.name}</h1>
      <p className="path-aim">{path.aim}</p>
      <ol className="step-list">
        {path.steps.map((s, i) => {
          const st = states.get(s.id)!;
          return (
            <li key={s.id} className={`step-item ${st}`}>
              <a href={`#/step/${s.id}`}>
                <span className="step-mark" aria-label={st}>
                  {MARK[st]}
                </span>
                <span className="step-num">{i + 1}</span>
                <span className="step-title">{s.title}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

interface StepProps {
  stepId: string;
  paths: Path[];
  done: Record<string, string>;
  paintings: Painting[];
  onDone: (stepId: string, day: string | null) => void;
}

/** A step: the painting to make, its limits, what it trains and how to tell it worked. */
export function StepView({ stepId, paths, done, paintings, onDone }: StepProps) {
  const index = useMemo(() => stepIndex(paths), [paths]);
  const found = index.get(stepId);
  if (!found) return <p className="empty">No such step.</p>;
  const { path, step, index: i } = found;
  const state = stepStates(path, done).get(step.id)!;
  const tried = paintings.filter((p) => p.stepIds.includes(step.id));
  const missing = step.requires.filter((r) => !done[r]).map((r) => index.get(r)).filter(Boolean);

  return (
    <div className="step">
      <button className="link back" onClick={() => navigate(`/path/${path.id}`)}>
        ‹ {path.name}
      </button>
      <p className="step-kicker">
        {path.name} · {i + 1} of {path.steps.length}
      </p>
      <h1 className="page-title">{step.title}</h1>
      {state === 'locked' && (
        <p className="step-locked">
          First:{' '}
          {missing.map((r, k) => (
            <span key={r!.step.id}>
              {k > 0 && ', '}
              <a href={`#/step/${r!.step.id}`}>
                {r!.path.id === path.id ? r!.step.title : `${r!.path.name}: ${r!.step.title}`}
              </a>
            </span>
          ))}
        </p>
      )}
      <dl className="step-body">
        <dt>Paint</dt>
        <dd>{step.paint}</dd>
        <dt>Limits</dt>
        <dd>{step.limits}</dd>
        <dt>Trains</dt>
        <dd>{step.trains}</dd>
        <dt>It worked if</dt>
        <dd>{step.check}</dd>
      </dl>

      {tried.length > 0 && (
        <div className="step-paintings">
          {tried.map((p) => (
            <StepThumb key={p.id} painting={p} />
          ))}
        </div>
      )}

      <div className="step-actions">
        <a className="button secondary" href={`#/add/${step.id}`}>
          Add a painting
        </a>
        {done[step.id] ? (
          <span className="step-done">
            Done {longDate(done[step.id])} ·{' '}
            <button className="link" onClick={() => onDone(step.id, null)}>
              Undo
            </button>
          </span>
        ) : (
          <button className="button" onClick={() => onDone(step.id, dayOf())}>
            Mark done
          </button>
        )}
      </div>
    </div>
  );
}

function StepThumb({ painting }: { painting: Painting }) {
  const url = usePhoto(painting.thumbPath);
  return (
    <a className="step-thumb" href={`#/p/${painting.id}`} aria-label={painting.title || 'Untitled'}>
      {url ? <img src={url} alt="" /> : <span className="canvas blank" />}
    </a>
  );
}

interface PickerProps {
  paths: Path[];
  done: Record<string, string>;
  chosen: string[];
  onChange: (ids: string[]) => void;
  onClose?: () => void;
}

/** Tick the steps a painting practised: each path's next and open steps, plus any done ones. */
export function StepPicker({ paths, done, chosen, onChange, onClose }: PickerProps) {
  return (
    <div className="step-picker">
      <div className="step-picker-head">
        <span className="section-title">Practice</span>
        {onClose && (
          <button className="link" onClick={onClose}>
            Done
          </button>
        )}
      </div>
      {paths.map((path) => {
        const states = stepStates(path, done);
        const steps = path.steps.filter((s) => states.get(s.id) !== 'locked' || chosen.includes(s.id));
        if (!steps.length) return null;
        return (
          <div key={path.id} className="step-picker-path">
            <div className="step-picker-name">{path.name}</div>
            {steps.map((s) => (
              <label key={s.id} className="toggle-row">
                <input
                  type="checkbox"
                  checked={chosen.includes(s.id)}
                  onChange={(e) => onChange(e.target.checked ? [...chosen, s.id] : chosen.filter((x) => x !== s.id))}
                />
                <span>{s.title}</span>
              </label>
            ))}
          </div>
        );
      })}
    </div>
  );
}
