import { authorLabel, type Filters } from '../lib/query';
import { BookIcon } from './BookIcon';
import { MarkedText } from './MarkedText';
import type { Book, Quote } from '../lib/types';

export function locationLabel(q: Quote): string {
  const parts: string[] = [];
  if (q.page != null) parts.push(`p. ${q.page}`);
  if (q.locationStart != null)
    parts.push(q.locationEnd && q.locationEnd !== q.locationStart ? `loc. ${q.locationStart}–${q.locationEnd}` : `loc. ${q.locationStart}`);
  return parts.join(' · ');
}

interface Props {
  quote: Quote;
  book: Book | undefined;
  onOpen: (id: string) => void;
  onFilter: (f: Filters) => void;
}

export function QuoteCard({ quote: q, book, onOpen, onFilter }: Props) {
  return (
    <article className="card" onClick={() => onOpen(q.id)}>
      <h2 className={q.title ? 'q-title' : 'q-title untitled'}>
        {q.favorite && <span className="fav" aria-label="Favorite">★ </span>}
        {q.title ?? 'Untitled'}
      </h2>
      <MarkedText className="q-text clamp" text={q.text} marks={q.marks} />
      <div className="meta source-line" onClick={(e) => e.stopPropagation()}>
        {book && <BookIcon book={book} />}
        <span>
          <button className="link" onClick={() => onFilter({ bookId: q.bookId })}>
            {book?.title ?? 'Unknown book'}
          </button>
          <span aria-hidden> · </span>
          <button className="link" onClick={() => onFilter({ author: book?.author ?? '' })}>
            {authorLabel(book?.author ?? null)}
          </button>
          {locationLabel(q) && <span className="loc"> · {locationLabel(q)}</span>}
          {q.notes.some((n) => !n.struck) && (
            <span className="loc"> · {q.notes.filter((n) => !n.struck).length} {q.notes.filter((n) => !n.struck).length === 1 ? 'note' : 'notes'}</span>
          )}
        </span>
      </div>
    </article>
  );
}
