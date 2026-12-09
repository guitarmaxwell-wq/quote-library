import { useMemo } from 'react';
import { joinNames } from '../lib/authors';
import { colorsOf } from '../lib/covers';
import { authorLabel, filterQuotes, type Filters } from '../lib/query';
import type { Book, Library } from '../lib/types';
import { BookIcon } from './BookIcon';
import { QuoteCard } from './QuoteCard';

interface Props {
  book: Book;
  lib: Library;
  booksById: Map<string, Book>;
  onOpen: (id: string) => void;
  onFilter: (f: Filters) => void;
}

/** A book taken off the shelf: its cover, and every quote from it in reading order. */
export function BookView({ book, lib, booksById, onOpen, onFilter }: Props) {
  const quotes = useMemo(
    () => filterQuotes(lib.quotes, booksById, '', { bookId: book.id }, 'book'),
    [lib.quotes, booksById, book.id],
  );
  const [main] = colorsOf(book);

  return (
    <div className="book-view">
      <button className="link back" onClick={() => history.back()}>‹ Back to the shelf</button>
      <header className="book-head" style={{ ['--cover' as string]: main }}>
        {book.coverUrl ? (
          <img className="book-cover" src={book.coverUrl} alt="" referrerPolicy="no-referrer" />
        ) : (
          <BookIcon book={book} size="medium" />
        )}
        <div>
          <h1 className="book-title">{book.title}</h1>
          <p className="book-byline">
            <button className="link" onClick={() => onFilter({ author: book.author ?? '' })}>
              {authorLabel(book.author)}
            </button>
            {book.translators?.length ? <span className="translators">Translated by {joinNames(book.translators)}</span> : null}
          </p>
          <p className="muted small">
            {quotes.length} {quotes.length === 1 ? 'quotation' : 'quotations'} ·{' '}
            <a className="link" href={`#/book/${book.id}`}>
              Book settings
            </a>
          </p>
        </div>
      </header>
      <div className="list">
        {quotes.map((q) => (
          <QuoteCard key={q.id} quote={q} book={book} onOpen={onOpen} onFilter={onFilter} />
        ))}
      </div>
    </div>
  );
}
