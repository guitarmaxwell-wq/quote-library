import { useEffect, useRef, useState } from 'react';
import { authorLabel } from '../lib/query';
import type { Book, Quote } from '../lib/types';
import { MarkedText } from './MarkedText';
import { locationLabel } from './QuoteCard';
import { shortTitle } from '../lib/titles';

interface Props {
  /** Quotes to title, in order. Fixed when the queue starts so saving doesn't reshuffle it. */
  ids: string[];
  /** Live quotes, so going Back shows what was just saved. */
  quotesById: Map<string, Quote>;
  booksById: Map<string, Book>;
  onSave: (id: string, patch: Partial<Quote>) => void;
  onDone: () => void;
}

/** Shows quotes one at a time so each can be given a title right after import. */
export function TitleQueue({ ids, quotesById, booksById, onSave, onDone }: Props) {
  const [index, setIndex] = useState(0);
  // Removed quotes drop out of the queue, so the next one slides into place.
  const quotes = ids.map((id) => quotesById.get(id)).filter((x): x is Quote => !!x && !x.removed);
  const [lastRemoved, setLastRemoved] = useState<string | null>(null);
  const titled = quotes.filter((x) => x.title).length;
  const q = quotes[index];
  const [title, setTitle] = useState(q?.title ?? '');
  const titleRef = useRef<HTMLInputElement>(null);

  // Reset only when moving to another quote: background tagging updates the quote object
  // while you type, and that must not wipe the title in progress.
  useEffect(() => {
    setTitle(q?.title ?? '');
    titleRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id]);

  const undoBar = lastRemoved && (
    <p className="undo-bar" role="status">
      Quote removed.{' '}
      <button
        className="link"
        onClick={() => {
          onSave(lastRemoved, { removed: false });
          setLastRemoved(null);
        }}
      >
        Undo
      </button>
    </p>
  );

  if (!q) {
    return (
      <div className="empty">
        {undoBar}
        <h1 className="page-title">All done</h1>
        <p>
          {titled} of {quotes.length} {quotes.length === 1 ? 'quote has' : 'quotes have'} a title.
        </p>
        <button className="button" onClick={onDone}>Go to library</button>
      </div>
    );
  }

  const book = booksById.get(q.bookId);
  const next = () => setIndex((i) => i + 1);

  const remove = () => {
    onSave(q.id, { removed: true });
    setLastRemoved(q.id);
    titleRef.current?.focus();
  };

  const saveAndNext = () => {
    setLastRemoved(null);
    const patch: Partial<Quote> = {};
    const t = title.trim();
    if (t && t !== (q.title ?? '')) Object.assign(patch, { title: t, titleEdited: true });
    if (Object.keys(patch).length) onSave(q.id, patch);
    next();
  };

  return (
    <div className="queue">
      <div className="queue-top">
        <span className="muted small">
          {index + 1} of {quotes.length}
        </span>
        <button className="link" onClick={onDone}>Finish later</button>
      </div>
      {undoBar}
      <div className="progress" aria-hidden>
        <div style={{ width: `${(index / quotes.length) * 100}%` }} />
      </div>

      <article className="queue-card">
        <MarkedText className="q-text large" text={q.text} marks={q.marks} />
        <p className="meta">
          <em>{book ? shortTitle(book.title) : 'Unknown book'}</em> · {authorLabel(book?.author ?? null)}
          {locationLabel(q) && <span className="loc"> · {locationLabel(q)}</span>}
        </p>
      </article>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveAndNext();
        }}
      >
        <label className="field">
          <span>Title</span>
          <input
            ref={titleRef}
            className="title-input"
            value={title}
            placeholder="Give this quote a title"
            onChange={(e) => setTitle(e.target.value)}
            enterKeyHint="next"
          />
        </label>
        <div className="actions">
          <button className="button" type="submit">{title.trim() ? 'Save & next' : 'Next'}</button>
          {index > 0 && (
            <button className="button secondary" type="button" onClick={() => { setLastRemoved(null); setIndex((i) => i - 1); }}>
              Back
            </button>
          )}
          <button className="link remove-quote" type="button" onClick={remove}>
            Remove this quote
          </button>
        </div>
        <p className="muted small hint">Press Enter to save and go to the next quote. Leave the title empty to skip. Don't care about one anymore? Remove it; it won't come back with your next import.</p>
      </form>
    </div>
  );
}
