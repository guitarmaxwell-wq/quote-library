import { useMemo } from 'react';
import { filterQuotes, type Filters } from '../lib/query';
import type { Book, Library } from '../lib/types';
import { QuoteCard } from './QuoteCard';

interface Props {
  lib: Library;
  booksById: Map<string, Book>;
  onOpen: (id: string) => void;
  onFilter: (f: Filters) => void;
}

/** Every quote I've starred, newest first. */
export function FavoritesView({ lib, booksById, onOpen, onFilter }: Props) {
  const quotes = useMemo(
    () => filterQuotes(lib.quotes.filter((q) => q.favorite), booksById, '', {}, 'newest'),
    [lib.quotes, booksById],
  );
  return (
    <div className="folder-view">
      <button className="link back" onClick={() => history.back()}>‹ Back</button>
      <h1 className="folder-title">★ Favorites</h1>
      <div className="list">
        {quotes.map((q) => (
          <QuoteCard key={q.id} quote={q} book={booksById.get(q.bookId)} onOpen={onOpen} onFilter={onFilter} />
        ))}
        {!quotes.length && <p className="empty">No favorites yet.</p>}
      </div>
    </div>
  );
}
