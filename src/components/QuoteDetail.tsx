import { useEffect, useRef, useState } from 'react';
import { joinNames } from '../lib/authors';
import { sourceLabel } from '../lib/books';
import { isFullyMarked, reanchorMarks, removeMark, selectionOffsets, toggleMark } from '../lib/marks';
import { authorLabel, displayTag, parseSubjectsInput, type Filters } from '../lib/query';
import type { Book, Folder, Idea, Quote } from '../lib/types';
import { BookIcon } from './BookIcon';
import { MarkedText } from './MarkedText';
import { ConfirmButton } from './ConfirmButton';
import { LinkedQuotes } from './LinkedQuotes';
import { NotesThread, addNote, deleteNote, strikeNote } from './NotesThread';
import { locationLabel } from './QuoteCard';
import { shortTitle } from '../lib/titles';

interface Props {
  quote: Quote;
  book: Book | undefined;
  folders: Folder[];
  onSave: (id: string, patch: Partial<Quote>) => void;
  onFilter: (f: Filters) => void;
  onCreateFolder: (name: string) => string;
  ideas: Idea[];
  /** Visible quotes, for linking. */
  quotes: Quote[];
  booksById: Map<string, Book>;
  onLink: (quoteId: string, otherId: string, ideaId?: string) => void;
  onUnlink: (quoteId: string, ideaId: string) => void;
  onRenameIdea: (ideaId: string, name: string) => void;
  onOpen: (id: string) => void;
  /** After the wording changed, so its themes and meaning are worked out again. */
  onTextReworded: () => void;
}

export function QuoteDetail({ quote: q, book, folders, onSave, onFilter, onCreateFolder, ideas, quotes, booksById, onLink, onUnlink, onRenameIdea, onOpen, onTextReworded }: Props) {
  // Editing the passage itself (to fix spacing and the like); tucked away at the bottom.
  const [draftText, setDraftText] = useState<string | null>(null);
  const saveText = () => {
    const text = draftText?.trim();
    setDraftText(null);
    if (!text || text === q.text) return;
    const patch: Partial<Quote> = { text, marks: reanchorMarks(q.marks, text) };
    // Spacing-only fixes don't change the meaning; anything else is looked at again.
    const reworded = text.replace(/\s+/g, '') !== q.text.replace(/\s+/g, '');
    if (reworded) Object.assign(patch, { autoSubjects: null, embedding: null, tagVersion: null });
    onSave(q.id, patch);
    if (reworded) onTextReworded();
  };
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
      // The big first letter can't be reached with a finger, so a selection that starts inside
      // the first word starts at the beginning.
      const text = textRef.current?.textContent ?? '';
      if (s && s.start > 0 && !/\s/.test(text.slice(0, s.start))) s.start = 0;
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

      {draftText !== null ? (
        <div className="text-edit">
          <textarea
            className="q-text large"
            autoFocus
            value={draftText}
            rows={Math.max(4, Math.ceil(draftText.length / 45))}
            aria-label="Quote text"
            onChange={(e) => setDraftText(e.target.value)}
          />
          <div className="text-edit-actions">
            <button className="button" disabled={!draftText.trim() || draftText.trim() === q.text} onClick={saveText}>
              Save text
            </button>
            <button className="button secondary" onClick={() => setDraftText(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
      <MarkedText
        ref={textRef}
        className={q.marks.some((m) => m.start === 0) ? 'q-text large selectable first-marked' : 'q-text large selectable'}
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
      )}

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

      <NotesThread
        notes={q.notes}
        heading="Notes"
        onPost={(text) => onSave(q.id, { notes: addNote(q.notes, text) })}
        onStrike={(id) => onSave(q.id, { notes: strikeNote(q.notes, id) })}
        onDelete={(id) => onSave(q.id, { notes: deleteNote(q.notes, id) })}
      />

      <LinkedQuotes
        quote={q}
        ideas={ideas}
        quotes={quotes}
        booksById={booksById}
        onLink={onLink}
        onUnlink={onUnlink}
        onRename={onRenameIdea}
        onOpen={onOpen}
      />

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

      <div className="remove-row">
        {draftText === null && (
          <button
            className="link edit-text"
            onClick={() => {
              setDraftText(q.text);
              window.scrollTo({ top: 0 });
            }}
          >
            Edit text
          </button>
        )}
        <ConfirmButton
          label="Remove quote"
          message="Remove this quote from your library? It won't come back when you import again. You can bring it back from the book's settings."
          confirmLabel="Remove"
          danger
          onConfirm={() => {
            onSave(q.id, { removed: true });
            history.back();
          }}
        />
      </div>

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
