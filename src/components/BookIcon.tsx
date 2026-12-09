import { useState } from 'react';
import { colorsOf, inkOn } from '../lib/covers';
import type { Book } from '../lib/types';

/**
 * A small book cover. When the book has a cover image it's a miniature of the real cover;
 * otherwise a stand-in in the book's colours: a coloured board, a band and the title's first letter.
 */
export function BookIcon({ book, size = 'small' }: { book: Book; size?: 'small' | 'medium' }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (book.coverUrl && broken !== book.coverUrl) {
    return (
      <img
        className={`book-icon book-icon-img ${size}`}
        src={book.coverUrl}
        alt=""
        aria-hidden
        loading="lazy"
        referrerPolicy="no-referrer"
        title={book.title}
        onError={() => setBroken(book.coverUrl)}
      />
    );
  }
  const [main, second] = colorsOf(book);
  const letter = book.title.replace(/^(the|a|an)\s+/i, '').trim().charAt(0).toUpperCase() || '·';
  return (
    <span
      className={`book-icon ${size}`}
      style={{ background: main, color: inkOn(main), borderColor: second }}
      aria-hidden
      title={book.title}
    >
      <span className="book-icon-band" style={{ background: second }} />
      <span className="book-icon-letter">{letter}</span>
    </span>
  );
}
