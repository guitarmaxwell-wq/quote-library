import { useMemo } from 'react';
import { authorLabel, countBy } from '../lib/query';
import type { Book, Library } from '../lib/types';

interface Props {
  lib: Library;
  onUpdateBook: (id: string, patch: Partial<Pick<Book, 'hidden'>>) => void;
}

/** Every book, including hidden ones, with a switch for whether it appears in the library. */
export function BooksView({ lib, onUpdateBook }: Props) {
  const counts = useMemo(() => countBy(lib.quotes, (q) => [q.bookId]), [lib.quotes]);
  const books = useMemo(() => [...lib.books].sort((a, b) => a.title.localeCompare(b.title)), [lib.books]);
  const shown = books.filter((b) => !b.hidden).length;

  return (
    <div className="books">
      <button className="link back" onClick={() => history.back()}>‹ Back</button>
      <h1 className="page-title">Manage books</h1>
      <p className="muted small">
        {shown} of {books.length} books in your library. Untick a book to hide it from your library, browse and
        search. Its quotes are kept. Tap a book to rename it or combine editions.
      </p>
      <ul className="rows">
        {books.map((b) => (
          <li key={b.id} className={b.hidden ? 'book-row is-hidden' : 'book-row'}>
            <input
              type="checkbox"
              checked={!b.hidden}
              aria-label={`Show ${b.title} in library`}
              onChange={(e) => onUpdateBook(b.id, { hidden: !e.target.checked })}
            />
            <a href={`#/book/${b.id}`}>
              <span>
                <em>{b.title}</em>
                <small className="muted"> {authorLabel(b.author)}</small>
                {b.sourceKeys.length > 1 && <small className="muted"> · {b.sourceKeys.length} editions</small>}
              </span>
              <span className="count">{counts.get(b.id) ?? 0}</span>
            </a>
          </li>
        ))}
      </ul>
      {!books.length && <p className="empty">No books yet.</p>}
    </div>
  );
}
