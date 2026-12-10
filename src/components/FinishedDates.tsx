import { useState } from 'react';
import { dayKey } from '../lib/daily';

const toDate = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d); // a local date, not UTC midnight
};

/** "2026-12-09" → "December 9, 2026". */
export function formatDay(day: string): string {
  return toDate(day).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

/** The latest finishing day for the book header: "November 30" this year, "March 14, 2025" otherwise. */
export function finishedLabel(days: string[]): string | null {
  const latest = days[days.length - 1];
  if (!latest) return null;
  const d = toDate(latest);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(undefined, sameYear ? { month: 'long', day: 'numeric' } : { year: 'numeric', month: 'long', day: 'numeric' });
}

interface Props {
  /** Days I finished the book (YYYY-MM-DD), oldest first; more than one for rereads. */
  days: string[];
  /** The day of my last highlight in the book, offered as a likely finishing day. */
  lastHighlight: string | null;
  onChange: (days: string[]) => void;
}

/** Every day I finished the book, with Remove, and a date field to add one. */
export function FinishedEditor({ days, lastHighlight, onChange }: Props) {
  const today = dayKey(new Date());
  const [draft, setDraft] = useState(today);

  const add = (day: string) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) onChange([...new Set([...days, day])].sort());
  };

  return (
    <div className="finished-form">
      {days.length > 0 && (
        <ul className="plain finished-list">
          {[...days].reverse().map((d) => (
            <li key={d}>
              Finished {formatDay(d)}{' '}
              <button className="link small" onClick={() => onChange(days.filter((x) => x !== d))}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="finished-buttons">
        <input type="date" value={draft} max={today} aria-label="Day finished" onChange={(e) => setDraft(e.target.value)} />
        <button className="button secondary" disabled={!draft || days.includes(draft)} onClick={() => add(draft)}>
          Finished
        </button>
        {lastHighlight && !days.includes(lastHighlight) && (
          <button className="link small" onClick={() => add(lastHighlight)}>
            Last highlight, {formatDay(lastHighlight)}
          </button>
        )}
      </div>
    </div>
  );
}
