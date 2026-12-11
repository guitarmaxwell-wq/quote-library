import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { joinNames } from '../lib/authors';
import { colorsOf } from '../lib/covers';
import { authorLabel, filterQuotes, type Filters } from '../lib/query';
import type { BookPatch } from '../lib/store';
import type { Book, Library } from '../lib/types';
import { shortTitle, titleExtras } from '../lib/titles';
import { BookIcon } from './BookIcon';
import { QuoteCard } from './QuoteCard';
import { NotesThread, addNote, deleteNote, strikeNote } from './NotesThread';
import { FinishedEditor, finishedLabel } from './FinishedDates';
import { dayKey } from '../lib/daily';

interface Props {
  book: Book;
  lib: Library;
  booksById: Map<string, Book>;
  onOpen: (id: string) => void;
  onFilter: (f: Filters) => void;
  onUpdateBook: (id: string, patch: BookPatch) => void;
}

/**
 * A book taken off the shelf. The header shows only the title, author and when I finished it;
 * everything else is behind the info button. Then my notes on the book, then its quotes.
 */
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
  const [infoOpen, setInfoOpen] = useState(false);
  const finished = finishedLabel(book.finishedOn);

  // The cover is as tall as the title, author and finished lines (which may wrap), in a 2:3 shape.
  const textRef = useRef<HTMLDivElement>(null);
  const [coverHeight, setCoverHeight] = useState(0);
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const measure = () => setCoverHeight(el.getBoundingClientRect().height);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="book-view">
      <button className="link back" onClick={() => history.back()}>‹ Back to the shelf</button>
      <div className="book-head-wrap">
        <header className="book-head" style={{ ['--cover' as string]: main }}>
          <div className="book-cover-box" style={{ height: coverHeight, width: (coverHeight * 2) / 3 }}>
            {book.coverUrl ? (
              <img className="book-cover" src={book.coverUrl} alt="" referrerPolicy="no-referrer" />
            ) : (
              <BookIcon book={book} size="medium" />
            )}
          </div>
          <div className="book-head-text" ref={textRef}>
            <h1 className="book-title">{shortTitle(book.title)}</h1>
            <button className="link book-author" onClick={() => onFilter({ author: book.author ?? '' })}>
              {authorLabel(book.author)}
            </button>
            {finished && <p className="book-finished">Finished {finished}</p>}
          </div>
          <button
            className={infoOpen ? 'info-button on' : 'info-button'}
            aria-label="Book details"
            aria-expanded={infoOpen}
            onClick={() => setInfoOpen((o) => !o)}
          >
            i
          </button>
        </header>
        {infoOpen && (
          <div className="book-info">
            {extras.subtitle && <p className="book-subtitle">{extras.subtitle}</p>}
            {book.translators?.length ? <p>Translated by {joinNames(book.translators)}</p> : null}
            {extras.notes.length > 0 && <p className="book-edition">{extras.notes.join(' · ')}</p>}
            {book.pageCount ? <p>{book.pageCount} pages</p> : null}
            <p>
              {quotes.length} {quotes.length === 1 ? 'quotation' : 'quotations'}
            </p>
            <FinishedEditor
              days={book.finishedOn}
              lastHighlight={lastHighlight}
              onChange={(finishedOn) => onUpdateBook(book.id, { finishedOn })}
            />
            <p>
              <a className="link" href={`#/book/${book.id}`}>
                Book settings
              </a>
            </p>
          </div>
        )}
      </div>
      <NotesThread
        className="book-notes"
        notes={book.notes}
        onPost={(text) => onUpdateBook(book.id, { notes: addNote(book.notes, text) })}
        onStrike={(id) => onUpdateBook(book.id, { notes: strikeNote(book.notes, id) })}
        onDelete={(id) => onUpdateBook(book.id, { notes: deleteNote(book.notes, id) })}
      />
      <hr className="book-quotes-rule" />
      <div className="list">
        {quotes.map((q) => (
          <QuoteCard key={q.id} quote={q} book={book} onOpen={onOpen} onFilter={onFilter} />
        ))}
      </div>
    </div>
  );
}
