import { useEffect, useRef, useState } from 'react';
import { joinNames } from '../lib/authors';
import { sourceLabel } from '../lib/books';
import { isFullyMarked, removeMark, selectionOffsets, toggleMark } from '../lib/marks';
import { authorLabel, displayTag, parseSubjectsInput, type Filters } from '../lib/query';
import type { Book, Folder, Note, Quote } from '../lib/types';
import { BookIcon } from './BookIcon';
import { MarkedText } from './MarkedText';
import { locationLabel } from './QuoteCard';
import { shortTitle } from '../lib/titles';

interface Props {
  quote: Quote;
  book: Book | undefined;
  folders: Folder[];
  onSave: (id: string, patch: Partial<Quote>) => void;
  onFilter: (f: Filters) => void;
  onCreateFolder: (name: string) => string;
}

const noteDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function QuoteDetail({ quote: q, book, folders, onSave, onFilter, onCreateFolder }: Props) {
  const initialSubjects = q.subjects.map(displayTag).join(', ');
  const [title, setTitle] = useState(q.title ?? '');
  const [subjects, setSubjects] = useState(initialSubjects);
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
  const selectionIsMarked = !!selection && isFullyMarked(q.marks, q.text, selection.start, selection.end);

  const titleChanged = title.trim() !== (q.title ?? '');
  const subjectsChanged = subjects !== initialSubjects;
  const dirty = titleChanged || subjectsChanged;

  const save = () => {
    const patch: Partial<Quote> = {};
    if (titleChanged) Object.assign(patch, { title: title.trim() || null, titleEdited: true });
    if (subjectsChanged) Object.assign(patch, { subjects: parseSubjectsInput(subjects), subjectsEdited: true });
    onSave(q.id, patch);
    setSaved(true);
  };

  const date = q.highlightedAt
    ? new Date(q.highlightedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
    : null;
  const translators = book?.translators?.length ? book.translators : null;
  const autoCount = q.autoSubjects?.length ?? 0;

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
          // A drag that ends on a highlight is a selection (e.g. to un-highlight part of it), not a tap.
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) return;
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
                onSave(q.id, { marks: toggleMark(q.marks, q.text, selection.start, selection.end) });
                window.getSelection()?.removeAllRanges();
                setSelection(null);
              }}
            >
              {selectionIsMarked ? 'Un-highlight' : 'Highlight'}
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

      <div className="meta source-line">
        {book && <BookIcon book={book} size="small" />}
        <span>
          <button className="link" onClick={() => onFilter({ bookId: q.bookId })}>{book ? shortTitle(book.title) : 'Unknown book'}</button>
          {' · '}
          <button className="link" onClick={() => onFilter({ author: book?.author ?? '' })}>{authorLabel(book?.author ?? null)}</button>
          {translators && <span className="translators"> · translated by {joinNames(translators)}</span>}
          <br />
          <span className="loc">{[locationLabel(q), date].filter(Boolean).join(' · ')}</span>
        </span>
      </div>

      <NotesThread notes={q.notes} onChange={(notes) => onSave(q.id, { notes })} />

      <FolderPicker
        folders={folders}
        selected={q.folderIds}
        onChange={(folderIds) => onSave(q.id, { folderIds })}
        onCreate={onCreateFolder}
      />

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

      {(dirty || saved) && (
        <button className="button" disabled={!dirty} onClick={save}>
          {saved && !dirty ? 'Saved' : 'Save title and tags'}
        </button>
      )}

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

/**
 * Dated notes, like comments: type and press Enter to post (Shift+Enter for a new line).
 * Notes can't be edited. Striking one out hides its words but keeps the date, so you can still
 * see there was a thought on that day.
 */
function NotesThread({ notes, onChange }: { notes: Note[]; onChange: (notes: Note[]) => void }) {
  const [draft, setDraft] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);

  const post = () => {
    const text = draft.trim();
    if (!text) return;
    onChange([...notes, { id: crypto.randomUUID(), text, createdAt: new Date().toISOString(), struck: false }]);
    setDraft('');
  };

  return (
    <section className="notes">
      <h2 className="section-title">Notes</h2>
      {notes.length === 0 && <p className="muted small">What does this passage make you think? Your notes are dated, so you can look back later.</p>}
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
                      onChange(notes.map((x) => (x.id === n.id ? { ...x, struck: true } : x)));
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
          placeholder="Add a note…"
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
          Post
        </button>
      </div>
      <p className="muted small note-hint">Enter posts the note · Shift+Enter for a new line</p>
    </section>
  );
}

/** Tap a folder to put the quote in it (or take it out); quotes can be in several folders. */
function FolderPicker({
  folders,
  selected,
  onChange,
  onCreate,
}: {
  folders: Folder[];
  selected: string[];
  onChange: (ids: string[]) => void;
  onCreate: (name: string) => string;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const sortedFolders = [...folders].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));

  const create = () => {
    const n = name.trim();
    if (!n) return;
    const existing = folders.find((f) => f.name.toLowerCase() === n.toLowerCase());
    const id = existing?.id ?? onCreate(n);
    if (!selected.includes(id)) onChange([...selected, id]);
    setName('');
    setAdding(false);
  };

  return (
    <section className="folder-picker">
      <h2 className="section-title">Folders</h2>
      <div className="chips">
        {sortedFolders.map((f) => {
          const on = selected.includes(f.id);
          return (
            <button
              key={f.id}
              className={on ? 'chip on' : 'chip'}
              aria-pressed={on}
              onClick={() => onChange(on ? selected.filter((x) => x !== f.id) : [...selected, f.id])}
            >
              {on ? '✓ ' : ''}
              {f.name}
            </button>
          );
        })}
        {adding ? (
          <form
            className="new-folder"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <input autoFocus value={name} placeholder="Folder name" onChange={(e) => setName(e.target.value)} />
            <button className="link" type="submit" disabled={!name.trim()}>
              Add
            </button>
            <button className="link" type="button" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <button className="chip add" onClick={() => setAdding(true)}>
            + New folder
          </button>
        )}
      </div>
    </section>
  );
}
