import { useEffect, useRef, useState } from 'react';
import { NotesThread, addNote, deleteNote, noteDate, strikeNote } from '../components/NotesThread';
import { shortTitle } from '../lib/titles';
import { MOODS, longDate, surname, type JournalBook, type JournalDay } from './days';

interface EditorProps {
  data: JournalDay;
  finished: JournalBook[];
  /** Minutes meditated in Spirit that day. */
  satMinutes?: number;
  /** Paintings finished in the Gallery that day. */
  paintings?: number;
  /** Minutes trained in the Training log that day. */
  trainMinutes?: number;
  onSave: (d: JournalDay) => void;
}

/** A day to write in: mood, any book finished, the day's entries, and what I'm grateful for. */
export function DayEditor({ data, finished, satMinutes, paintings, trainMinutes, onSave }: EditorProps) {
  const latest = useRef(data);
  latest.current = data;
  const save = (patch: Partial<JournalDay>) => onSave({ ...latest.current, ...patch });

  return (
    <section className="jday">
      <MoodPicker value={data.mood} onChange={(mood) => save({ mood })} />
      <Activity satMinutes={satMinutes} paintings={paintings} trainMinutes={trainMinutes} />
      <FinishedBooks books={finished} />
      <NotesThread
        className="jentries"
        notes={data.entries}
        placeholder="Write…"
        onPost={(text) => save({ entries: addNote(latest.current.entries, text) })}
        onStrike={(id) => save({ entries: strikeNote(latest.current.entries, id) })}
        onDelete={(id) => save({ entries: deleteNote(latest.current.entries, id) })}
      />
      <Gratitude value={data.grateful} onSave={(grateful) => save({ grateful })} />
    </section>
  );
}

/** Seven steps from awful to wonderful. Tapping the chosen one again clears it. */
export function MoodPicker({ value, onChange }: { value: number | null; onChange: (m: number | null) => void }) {
  return (
    <div className="mood">
      <div className="mood-steps" role="radiogroup" aria-label="Mood">
        {MOODS.map((label, i) => {
          const m = i + 1;
          return (
            <button
              key={m}
              role="radio"
              aria-checked={value === m}
              aria-label={label}
              title={label}
              className={value === m ? 'mood-step on' : 'mood-step'}
              style={{ ['--mood' as string]: `var(--mood-${m})` }}
              onClick={() => onChange(value === m ? null : m)}
            />
          );
        })}
      </div>
      <div className="mood-word" style={value ? { ['--mood' as string]: `var(--mood-${value})` } : undefined}>
        {value ? MOODS[value - 1] : ' '}
      </div>
    </div>
  );
}

/** Small marks for what the other apps saw that day: a meditation sitting, a painting finished. */
function Activity({ satMinutes, paintings, trainMinutes }: { satMinutes?: number; paintings?: number; trainMinutes?: number }) {
  if (!satMinutes && !paintings && !trainMinutes) return null;
  return (
    <div className="jactivity">
      {trainMinutes ? (
        <a className="jact" href="/train/" target="_blank" rel="noopener" title={`Trained ${trainMinutes} min`} aria-label={`Trained ${trainMinutes} minutes`}>
          <DumbbellIcon />
          <span>{trainMinutes} min</span>
        </a>
      ) : null}
      {satMinutes ? (
        <span className="jact" title={`Meditated ${satMinutes} min`} aria-label={`Meditated ${satMinutes} minutes`}>
          <EnsoIcon />
          <span>{satMinutes} min</span>
        </span>
      ) : null}
      {paintings ? (
        <a
          className="jact"
          href="/paint/"
          target="_blank"
          rel="noopener"
          title={paintings === 1 ? 'Finished a painting' : `Finished ${paintings} paintings`}
          aria-label={paintings === 1 ? 'Finished a painting' : `Finished ${paintings} paintings`}
        >
          <EaselIcon />
          {paintings > 1 && <span>{paintings}</span>}
        </a>
      ) : null}
    </div>
  );
}

/** A dumbbell, for a workout. */
function DumbbellIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 12h8" />
      <rect x="4" y="7" width="4" height="10" rx="1" />
      <rect x="16" y="7" width="4" height="10" rx="1" />
      <path d="M2 10v4M22 10v4" />
    </svg>
  );
}

/** A small framed canvas on an easel, for a finished painting. */
function EaselIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="3.5" width="14" height="11" rx="0.5" />
      <path d="M8 11.5l3-3 2.5 2.5 1.5-1.5 2 2" />
      <path d="M9 14.5L6.5 21M15 14.5l2.5 6.5M12 14.5V19" />
    </svg>
  );
}

/** A brushed circle, for a sitting. */
function EnsoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
      <path
        d="M19.2 8.6A8 8 0 1 1 13.6 4.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FinishedBooks({ books }: { books: JournalBook[] }) {
  if (!books.length) return null;
  return (
    <ul className="jbooks">
      {books.map((b) => (
        <li key={b.id}>
          {/* Opens the book in the Quote Library. */}
          <a className="jbook" href={`/#/book/${b.id}`} target="_blank" rel="noopener">
            {b.coverUrl ? <img src={b.coverUrl} alt="" /> : <span className="jbook-blank" />}
            <span>
              <span className="jbook-label">Finished</span>
              <span className="jbook-title">{shortTitle(b.title)}</span>
              {b.author && <span className="jbook-author">{surname(b.author)}</span>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** "I'm grateful for:" — saved as you pause typing and when you leave the box. */
function Gratitude({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  // Take changes from another device, unless I'm typing here.
  useEffect(() => {
    if (!focused.current) setDraft(value);
  }, [value]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const commit = (v: string) => {
    window.clearTimeout(timer.current);
    if (v !== value) onSave(v);
  };

  return (
    <label className="jgrateful-edit">
      <span className="section-title">I'm grateful for:</span>
      <textarea
        rows={3}
        value={draft}
        onFocus={() => (focused.current = true)}
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => onSave(v), 1000);
        }}
        onBlur={(e) => {
          focused.current = false;
          commit(e.target.value);
        }}
      />
    </label>
  );
}

/** A past day as it reads in the list; the date opens it to add to it. */
export function DaySummary({
  data,
  finished,
  satMinutes,
  paintings,
  trainMinutes,
}: {
  data: JournalDay;
  finished: JournalBook[];
  satMinutes?: number;
  paintings?: number;
  trainMinutes?: number;
}) {
  const entries = [...data.entries].reverse();
  return (
    <article className="jsummary">
      <header>
        <a className="jsummary-date" href={`#/day/${data.day}`}>
          {longDate(data.day)}
        </a>
        {data.mood && (
          <span className="mood-tag" style={{ ['--mood' as string]: `var(--mood-${data.mood})` }}>
            {MOODS[data.mood - 1]}
          </span>
        )}
      </header>
      <Activity satMinutes={satMinutes} paintings={paintings} trainMinutes={trainMinutes} />
      <FinishedBooks books={finished} />
      {entries.map((n) => (
        <div key={n.id} className="jsummary-entry">
          <div className="note-date">{noteDate(n.createdAt)}</div>
          {n.struck ? <p className="note-text redacted">{n.text.replace(/\S/g, '█')}</p> : <p className="note-text">{n.text}</p>}
        </div>
      ))}
      {data.grateful.trim() && (
        <p className="jgrateful">
          <span>I'm grateful for:</span> {data.grateful.trim()}
        </p>
      )}
    </article>
  );
}
