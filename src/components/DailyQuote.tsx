import type { Holiday } from '../lib/daily';
import { authorLabel } from '../lib/query';
import type { Book, Quote } from '../lib/types';
import { BookIcon } from './BookIcon';
import { MarkedText } from './MarkedText';
import { shortTitle } from '../lib/titles';

/** The boxed "Quotation of the Day" under the masthead. Tap it to open the quote. */
export function DailyQuote({ quote, book, holiday, onOpen }: { quote: Quote; book: Book | undefined; holiday: Holiday | null; onOpen: (id: string) => void }) {
  return (
    <section className="daily" onClick={() => onOpen(quote.id)} role="link" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen(quote.id)}>
      <div className="daily-label">
        Quotation of the Day{holiday ? <span className="daily-holiday"> · {holiday.name}</span> : null}
      </div>
      {quote.title && <h2 className="daily-title">{quote.title}</h2>}
      <MarkedText className="q-text daily-text" text={quote.text} marks={quote.marks} />
      <div className="meta source-line daily-source">
        {book && <BookIcon book={book} />}
        <span>
          <em>{book ? shortTitle(book.title) : 'Unknown book'}</em> · {authorLabel(book?.author ?? null)}
        </span>
      </div>
    </section>
  );
}
