import { colorsOf, inkOn } from '../lib/covers';
import type { Book } from '../lib/types';

/**
 * A tiny simplified book cover in the cover's own colours: a coloured board, a band in the
 * second colour, and the title's first letter.
 */
export function BookIcon({ book, size = 'small' }: { book: Book; size?: 'small' | 'medium' }) {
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
