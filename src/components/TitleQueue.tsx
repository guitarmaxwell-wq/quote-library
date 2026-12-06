import { useEffect, useRef, useState } from 'react';
import { authorLabel, displayTag, parseSubjectsInput } from '../lib/query';
import type { Book, Quote } from '../lib/types';
import { locationLabel } from './QuoteCard';

interface Props {
  /** Quotes to title, in order. Fixed when the queue starts so saving doesn't reshuffle it. */
  ids: string[];
  /** Live quotes, so going Back shows what was just saved. */
  quotesById: Map<string, Quote>;
  booksById: Map<string, Book>;
  onSave: (id: string, patch: Partial<Quote>) => void;
  onDone: () => void;
}

/** Shows quotes one at a time so each can be given a title (and subjects) right after import. */
export function TitleQueue({ ids, quotesById, booksById, onSave, onDone }: Props) {
  const [index, setIndex] = useState(0);
  const quotes = ids.map((id) => quotesById.get(id)).filter((x): x is Quote => !!x);
  const titled = quotes.filter((x) => x.title).length;
  const q = quotes[index];
  const [title, setTitle] = useState(q?.title ?? '');
  const [subjects, setSubjects] = useState(q ? q.subjects.map(displayTag).join(', ') : '');
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitle(q?.title ?? '');
    setSubjects(q ? q.subjects.map(displayTag).join(', ') : '');
    titleRef.current?.focus();
  }, [q]);

  if (!q) {
    return (
      <div className="empty">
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

  const saveAndNext = () => {
    const patch: Partial<Quote> = {};
    const t = title.trim();
    if (t && t !== (q.title ?? '')) Object.assign(patch, { title: t, titleEdited: true });
    if (subjects !== q.subjects.map(displayTag).join(', '))
      Object.assign(patch, { subjects: parseSubjectsInput(subjects), subjectsEdited: true });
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
      <div className="progress" aria-hidden>
        <div style={{ width: `${(index / quotes.length) * 100}%` }} />
      </div>

      <article className="queue-card">
        <blockquote className="q-text large">{q.text}</blockquote>
        <p className="meta">
          <em>{book?.title ?? 'Unknown book'}</em> · {authorLabel(book?.author ?? null)}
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
        <label className="field">
          <span>Subjects <small>(optional, comma-separated)</small></span>
          <input value={subjects} placeholder="free will, suffering" onChange={(e) => setSubjects(e.target.value)} />
        </label>
        <div className="actions">
          <button className="button" type="submit">{title.trim() ? 'Save & next' : 'Next'}</button>
          {index > 0 && (
            <button className="button secondary" type="button" onClick={() => setIndex((i) => i - 1)}>
              Back
            </button>
          )}
        </div>
        <p className="muted small hint">Press Enter to save and go to the next quote. Leave the title empty to skip.</p>
      </form>
    </div>
  );
}
