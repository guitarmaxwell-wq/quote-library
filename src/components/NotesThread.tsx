import { useState } from 'react';
import type { Note } from '../lib/types';

export const noteDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** A note this new can still be deleted outright (a slip of the thumb); older ones are struck out. */
const DELETE_WINDOW_MS = 10 * 60 * 1000;
const isFresh = (n: Note) => Date.now() - Date.parse(n.createdAt) < DELETE_WINDOW_MS;

/** Phones and tablets: Enter makes a new line there, so a note is only sent with Post. */
const touchKeyboard = () => matchMedia('(pointer: coarse)').matches;

interface Props {
  /** The notes, stored oldest first; shown newest first. */
  notes: Note[];
  onPost: (text: string) => void;
  onStrike: (id: string) => void;
  onDelete: (id: string) => void;
  heading?: string;
  placeholder?: string;
  postLabel?: string;
  className?: string;
}

/**
 * Dated notes, like comments: on a computer Enter posts (Shift+Enter for a new line); on a phone
 * Enter is a new line and Post sends.
 * Notes can't be edited. Striking one out hides its words but keeps the date, so you can still
 * see there was a thought on that day.
 */
export function NotesThread({ notes, onPost, onStrike, onDelete, heading, placeholder = 'Add a note…', postLabel = 'Post', className = '' }: Props) {
  const [draft, setDraft] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);

  const post = () => {
    const text = draft.trim();
    if (!text) return;
    onPost(text);
    setDraft('');
  };

  return (
    <section className={`notes ${className}`}>
      {heading && <h2 className="section-title">{heading}</h2>}
      <div className="note-compose">
        <textarea
          rows={2}
          value={draft}
          placeholder={placeholder}
          aria-label={placeholder}
          enterKeyHint={touchKeyboard() ? 'enter' : 'send'}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !touchKeyboard()) {
              e.preventDefault();
              post();
            }
          }}
        />
        <button className="button" disabled={!draft.trim()} onClick={post}>
          {postLabel}
        </button>
      </div>
      <ol className="note-list">
        {/* Newest first: from the present down into the past. */}
        {[...notes].reverse().map((n) => (
          <li key={n.id} className={n.struck ? 'note struck' : 'note'}>
            <div className="note-date">{noteDate(n.createdAt)}</div>
            {n.struck ? (
              <p className="note-text redacted" aria-label="Struck-out note">
                {/* Same length as the original, but unreadable. */}
                {n.text.replace(/\S/g, '█')}
              </p>
            ) : (
              <p className="note-text">{n.text}</p>
            )}
            {!n.struck && isFresh(n) && confirming !== n.id ? (
              <button
                className="link note-strike"
                // Re-checked on tap, in case the page sat open past the window.
                onClick={() => (isFresh(n) ? onDelete(n.id) : setConfirming(n.id))}
              >
                Delete
              </button>
            ) : (
            !n.struck &&
              (confirming === n.id ? (
                <span className="note-confirm">
                  Strike this note out? Its words will be hidden for good.{' '}
                  <button
                    className="link"
                    onClick={() => {
                      onStrike(n.id);
                      setConfirming(null);
                    }}
                  >
                    Strike out
                  </button>{' '}
                  ·{' '}
                  <button className="link" onClick={() => setConfirming(null)}>
                    Keep
                  </button>
                </span>
              ) : (
                <button className="link note-strike" onClick={() => setConfirming(n.id)}>
                  Strike out
                </button>
              ))
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Helpers for a list of notes stored together (a quote's, or a book's). */
export const addNote = (notes: Note[], text: string, extra: Partial<Note> = {}): Note[] => [
  ...notes,
  { id: crypto.randomUUID(), text, createdAt: new Date().toISOString(), struck: false, ...extra },
];
export const deleteNote = (notes: Note[], id: string): Note[] => notes.filter((n) => n.id !== id);
export const strikeNote = (notes: Note[], id: string): Note[] => notes.map((n) => (n.id === id ? { ...n, struck: true } : n));
