import { authorLabel, displayTag, type Filters } from '../lib/query';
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
      <blockquote className="q-text clamp">{q.text}</blockquote>
      <div className="meta" onClick={(e) => e.stopPropagation()}>
        <button className="link" onClick={() => onFilter({ bookId: q.bookId })}>
          {book?.title ?? 'Unknown book'}
        </button>
        <span aria-hidden> · </span>
        <button className="link" onClick={() => onFilter({ author: book?.author ?? '' })}>
          {authorLabel(book?.author ?? null)}
        </button>
        {locationLabel(q) && <span className="loc"> · {locationLabel(q)}</span>}
      </div>
      {q.subjects.length > 0 && (
        <div className="chips" onClick={(e) => e.stopPropagation()}>
          {q.subjects.map((s) => (
            <button key={s} className="chip" onClick={() => onFilter({ subject: s })}>
              {displayTag(s)}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
