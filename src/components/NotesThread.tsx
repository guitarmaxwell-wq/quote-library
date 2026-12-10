import { useState } from 'react';
import type { Note } from '../lib/types';

export const noteDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

interface Props {
  /** The notes to show, oldest first. */
  notes: Note[];
  onPost: (text: string) => void;
  onStrike: (id: string) => void;
  heading: string;
  /** Shown when there are no notes yet. */
  intro: string;
  placeholder?: string;
  postLabel?: string;
  className?: string;
}

/**
 * Dated notes, like comments: type and press Enter to post (Shift+Enter for a new line).
 * Notes can't be edited. Striking one out hides its words but keeps the date, so you can still
 * see there was a thought on that day.
 */
export function NotesThread({ notes, onPost, onStrike, heading, intro, placeholder = 'Add a note…', postLabel = 'Post', className = '' }: Props) {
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
      <h2 className="section-title">{heading}</h2>
      {notes.length === 0 && <p className="muted small">{intro}</p>}
      <ol className="note-list">
        {notes.map((n) => (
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
            {!n.struck &&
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
              ))}
          </li>
        ))}
      </ol>
      <div className="note-compose">
        <textarea
          rows={2}
          value={draft}
          placeholder={placeholder}
          aria-label={placeholder}
          enterKeyHint="send"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              post();
            }
          }}
        />
        <button className="button" disabled={!draft.trim()} onClick={post}>
          {postLabel}
        </button>
      </div>
      <p className="muted small note-hint">Enter posts · Shift+Enter for a new line</p>
    </section>
  );
}

/** Helpers for a list of notes stored together (a quote's, or a book's). */
export const addNote = (notes: Note[], text: string, extra: Partial<Note> = {}): Note[] => [
  ...notes,
  { id: crypto.randomUUID(), text, createdAt: new Date().toISOString(), struck: false, ...extra },
];
export const strikeNote = (notes: Note[], id: string): Note[] => notes.map((n) => (n.id === id ? { ...n, struck: true } : n));
