import { useState } from 'react';
import { dayKey } from '../lib/daily';

/** "2026-12-09" → "December 9, 2026" (read as a local date, not UTC midnight). */
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

interface Props {
  /** Days I finished the book (YYYY-MM-DD), oldest first; more than one for rereads. */
  days: string[];
  /** The day of my last highlight in the book, offered as a likely finishing day. */
  lastHighlight: string | null;
  onChange: (days: string[]) => void;
}

/** When I finished the book: shown under the byline, with a small form to add or correct it. */
export function FinishedDates({ days, lastHighlight, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const today = dayKey(new Date());
  const [draft, setDraft] = useState(today);
  const latest = days[days.length - 1];
  const earlier = days.slice(0, -1).reverse();

  const add = (day: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    onChange([...new Set([...days, day])].sort());
    setEditing(false);
  };

  return (
    <div className="finished">
      {latest ? (
        <p className="finished-line">
          <span className="finished-mark" aria-hidden>✓</span> Finished {formatDay(latest)}
          {earlier.length > 0 && <span className="muted"> · also read {earlier.map(formatDay).join(', ')}</span>}
          {!editing && (
            <>
              {' '}
              <button className="link small" onClick={() => setEditing(true)}>
                Change
              </button>
            </>
          )}
        </p>
      ) : (
        !editing && (
          <button className="link finished-add" onClick={() => setEditing(true)}>
            Mark as finished…
          </button>
        )
      )}

      {editing && (
        <div className="finished-form">
          {days.length > 0 && (
            <ul className="plain finished-list">
              {[...days].reverse().map((d) => (
                <li key={d}>
                  {formatDay(d)}{' '}
                  <button className="link small" onClick={() => onChange(days.filter((x) => x !== d))}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="finished-input">
            <span className="small">{days.length ? 'Finished again on' : 'Finished on'}</span>
            <input type="date" value={draft} max={today} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <div className="finished-buttons">
            <button className="button" disabled={!draft} onClick={() => add(draft)}>
              Save
            </button>
            {lastHighlight && !days.includes(lastHighlight) && (
              <button className="link small" onClick={() => add(lastHighlight)}>
                Use my last highlight, {formatDay(lastHighlight)}
              </button>
            )}
            <button className="link small" onClick={() => setEditing(false)}>
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
