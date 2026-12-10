import type { Library } from './types';

/**
 * Combine another edition into `keepId`: its quotes move over (each keeps its own sourceKey,
 * so future imports of either edition still land in the right place) and the other book is removed.
 */
export function combineBooks(lib: Library, keepId: string, mergeId: string, now = new Date().toISOString()): Library {
  if (keepId === mergeId) return lib;
  const keep = lib.books.find((b) => b.id === keepId);
  const other = lib.books.find((b) => b.id === mergeId);
  if (!keep || !other) return lib;
  return {
    ...lib,
    books: lib.books
      .filter((b) => b.id !== mergeId)
      .map((b) => (b.id === keepId ? { ...b, sourceKeys: [...new Set([...b.sourceKeys, ...other.sourceKeys])] } : b)),
    quotes: lib.quotes.map((q) => (q.bookId === mergeId ? { ...q, bookId: keepId, updatedAt: now } : q)),
  };
}

/** "Anna Karenina (Penguin Classics)\nLeo Tolstoy" → "Anna Karenina (Penguin Classics) — Leo Tolstoy" */
export function sourceLabel(key: string): string {
  const [title, author] = key.split('\n');
  return author ? `${title} — ${author}` : title;
}

/** Only the books the library should show, and their quotes. */
export function visibleLibrary(lib: Library): Library {
  const hidden = new Set(lib.books.filter((b) => b.hidden).map((b) => b.id));
  if (!hidden.size && !lib.quotes.some((q) => q.removed)) return lib;
  return {
    ...lib,
    books: lib.books.filter((b) => !b.hidden),
    quotes: lib.quotes.filter((q) => !hidden.has(q.bookId) && !q.removed),
  };
}
