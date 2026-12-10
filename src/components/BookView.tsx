import { useMemo } from 'react';
import { joinNames } from '../lib/authors';
import { colorsOf } from '../lib/covers';
import { authorLabel, filterQuotes, type Filters } from '../lib/query';
import type { BookPatch } from '../lib/store';
import type { Book, Library } from '../lib/types';
import { shortTitle, titleExtras } from '../lib/titles';
import { BookIcon } from './BookIcon';
import { QuoteCard } from './QuoteCard';
import { NotesThread, addNote, strikeNote } from './NotesThread';
import { FinishedDates } from './FinishedDates';
import { dayKey } from '../lib/daily';

interface Props {
  book: Book;
  lib: Library;
  booksById: Map<string, Book>;
  onOpen: (id: string) => void;
  onFilter: (f: Filters) => void;
  onUpdateBook: (id: string, patch: BookPatch) => void;
}

/** A book taken off the shelf: its cover, and every quote from it in reading order. */
export function BookView({ book, lib, booksById, onOpen, onFilter, onUpdateBook }: Props) {
  const quotes = useMemo(
    () => filterQuotes(lib.quotes, booksById, '', { bookId: book.id }, 'book'),
    [lib.quotes, booksById, book.id],
  );
  const [main] = colorsOf(book);
  const extras = titleExtras(book.title);
  const lastHighlight = useMemo(() => {
    const times = quotes.map((q) => q.highlightedAt).filter((t): t is string => !!t).sort();
    return times.length ? dayKey(new Date(times[times.length - 1])) : null;
  }, [quotes]);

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
          <h1 className="book-title">{shortTitle(book.title)}</h1>
          {extras.subtitle && <p className="book-subtitle">{extras.subtitle}</p>}
          <p className="book-byline">
            <button className="link" onClick={() => onFilter({ author: book.author ?? '' })}>
              {authorLabel(book.author)}
            </button>
            {book.translators?.length ? <span className="translators">Translated by {joinNames(book.translators)}</span> : null}
          </p>
          <FinishedDates
            days={book.finishedOn}
            lastHighlight={lastHighlight}
            onChange={(finishedOn) => onUpdateBook(book.id, { finishedOn })}
          />
          <p className="muted small">
            {extras.notes.length > 0 && (
              <span className="book-edition">
                {extras.notes.join(' · ')}
                <br />
              </span>
            )}
            {quotes.length} {quotes.length === 1 ? 'quotation' : 'quotations'} ·{' '}
            <a className="link" href={`#/book/${book.id}`}>
              Book settings
            </a>
          </p>
        </div>
      </header>
      <NotesThread
        className="final-thoughts"
        heading="Final thoughts"
        intro="Finished it? What will you remember about this book?"
        placeholder="Your final thoughts…"
        notes={book.notes.filter((n) => n.final)}
        onPost={(text) => onUpdateBook(book.id, { notes: addNote(book.notes, text, { final: true }) })}
        onStrike={(id) => onUpdateBook(book.id, { notes: strikeNote(book.notes, id) })}
      />
      <NotesThread
        heading="Notes on the book"
        intro="Thoughts on the book as a whole, as you read. Each note is dated."
        placeholder="Add a note on the book…"
        notes={book.notes.filter((n) => !n.final)}
        onPost={(text) => onUpdateBook(book.id, { notes: addNote(book.notes, text) })}
        onStrike={(id) => onUpdateBook(book.id, { notes: strikeNote(book.notes, id) })}
      />
      <h2 className="section-title book-quotes-title">Quotations</h2>
      <div className="list">
        {quotes.map((q) => (
          <QuoteCard key={q.id} quote={q} book={book} onOpen={onOpen} onFilter={onFilter} />
        ))}
      </div>
    </div>
  );
}
