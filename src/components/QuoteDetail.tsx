import { useEffect, useRef, useState } from 'react';
import { sourceLabel } from '../lib/books';
import { addMark, removeMark, selectionOffsets } from '../lib/marks';
import { MarkedText } from './MarkedText';
import { authorLabel, displayTag, parseSubjectsInput, type Filters } from '../lib/query';
import type { Book, Quote } from '../lib/types';
import { locationLabel } from './QuoteCard';

interface Props {
  quote: Quote;
  book: Book | undefined;
  onSave: (id: string, patch: Partial<Quote>) => void;
  onFilter: (f: Filters) => void;
}

export function QuoteDetail({ quote: q, book, onSave, onFilter }: Props) {
  const initialSubjects = q.subjects.map(displayTag).join(', ');
  const [title, setTitle] = useState(q.title ?? '');
  const [subjects, setSubjects] = useState(initialSubjects);
  const [note, setNote] = useState(q.personalNote ?? '');
  const [saved, setSaved] = useState(false);

  // ---- In-app highlights ("marks") ----
  const textRef = useRef<HTMLQuoteElement>(null);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const [activeMark, setActiveMark] = useState<number | null>(null);
  useEffect(() => {
    const onChange = () => {
      const s = textRef.current ? selectionOffsets(textRef.current, window.getSelection()) : null;
      setSelection(s);
      if (s) setActiveMark(null);
    };
    document.addEventListener('selectionchange', onChange);
    return () => document.removeEventListener('selectionchange', onChange);
  }, []);

  const autoCount = q.autoSubjects?.length ?? 0;
  const titleChanged = title.trim() !== (q.title ?? '');
  const subjectsChanged = subjects !== initialSubjects;
  const noteChanged = note.trim() !== (q.personalNote ?? '');
  const dirty = titleChanged || subjectsChanged || noteChanged;

  const save = () => {
    const patch: Partial<Quote> = {};
    if (titleChanged) Object.assign(patch, { title: title.trim() || null, titleEdited: true });
    if (subjectsChanged) Object.assign(patch, { subjects: parseSubjectsInput(subjects), subjectsEdited: true });
    if (noteChanged) patch.personalNote = note.trim() || null;
    onSave(q.id, patch);
    setSaved(true);
  };

  const date = q.highlightedAt
    ? new Date(q.highlightedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
    : null;

  return (
    <div className="detail">
      <div className="detail-top">
        <button className="link back" onClick={() => history.back()}>‹ Back</button>
        <button
          className={q.favorite ? 'fav-toggle on' : 'fav-toggle'}
          aria-pressed={q.favorite}
          onClick={() => onSave(q.id, { favorite: !q.favorite })}
        >
          {q.favorite ? '★ Favorite' : '☆ Favorite'}
        </button>
      </div>

      <label className="field">
        <span>Title</span>
        <input className="title-input" value={title} placeholder="Untitled" onChange={(e) => { setTitle(e.target.value); setSaved(false); }} />
      </label>

      <MarkedText
        ref={textRef}
        className="q-text large selectable"
        text={q.text}
        marks={q.marks}
        activeMark={activeMark}
        onMarkClick={(i) => {
          window.getSelection()?.removeAllRanges();
          setActiveMark((cur) => (cur === i ? null : i));
        }}
      />
      {!q.marks.length && <p className="mark-hint">Select words in the quote to highlight them.</p>}

      {(selection || activeMark !== null) && (
        <div className="mark-bar" role="toolbar" aria-label="Highlight">
          {selection ? (
            <button
              className="button"
              // Keep the text selection alive while the button is pressed.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onSave(q.id, { marks: addMark(q.marks, q.text, selection.start, selection.end) });
                window.getSelection()?.removeAllRanges();
                setSelection(null);
              }}
            >
              Highlight
            </button>
          ) : (
            <>
              <button
                className="button"
                onClick={() => {
                  onSave(q.id, { marks: removeMark(q.marks, activeMark!) });
                  setActiveMark(null);
                }}
              >
                Remove highlight
              </button>
              <button className="button secondary" onClick={() => setActiveMark(null)}>
                Cancel
              </button>
            </>
          )}
        </div>
      )}

      <p className="meta">
        <button className="link" onClick={() => onFilter({ bookId: q.bookId })}>{book?.title ?? 'Unknown book'}</button>
        {' · '}
        <button className="link" onClick={() => onFilter({ author: book?.author ?? '' })}>{authorLabel(book?.author ?? null)}</button>
        <br />
        <span className="loc">{[locationLabel(q), date].filter(Boolean).join(' · ')}</span>
      </p>

      <label className="field">
        <span>Personal note</span>
        <textarea rows={5} value={note} placeholder="Your reflection…" onChange={(e) => { setNote(e.target.value); setSaved(false); }} />
      </label>

      <details className="subjects">
        <summary>
          Subjects <span className="count">{autoCount + q.subjects.length}</span>
        </summary>
        <p className="muted small">Used for search only.</p>
        {q.autoSubjects === null ? (
          <p className="muted small">Not tagged yet.</p>
        ) : (
          <p className="tag-list">{q.autoSubjects.map(displayTag).join(' · ') || 'No tags found.'}</p>
        )}
        <label className="field">
          <span>Your own tags <small>(comma-separated)</small></span>
          <input value={subjects} placeholder="free will, suffering" onChange={(e) => { setSubjects(e.target.value); setSaved(false); }} />
        </label>
      </details>

      <button className="button" disabled={!dirty} onClick={save}>
        {saved && !dirty ? 'Saved' : 'Save'}
      </button>

      {q.kindleNoteRaw && (
        <p className="raw-note">
          Kindle note: <span>{q.kindleNoteRaw}</span>
        </p>
      )}
      {book && book.sourceKeys.length > 1 && (
        <p className="raw-note">From the Kindle edition “{sourceLabel(q.sourceKey)}”</p>
      )}
    </div>
  );
}
