import { useEffect, useRef } from 'react';
import { coverColors, findOpenLibraryCover, findOpenLibraryPages } from './covers';
import type { BookPatch } from './store';
import type { Book } from './types';

const RETRY_AFTER_MS = 30 * 24 * 3600 * 1000; // look again for a missing cover after 30 days

/**
 * Fills in covers in the background, one book at a time: finds a cover for books without one
 * (Open Library), then takes colours from each cover for its spine and icon. Results are saved
 * to the book, so this happens once per book, not on every visit.
 */
export function useCoverFinder(books: Book[], updateBook: (id: string, patch: BookPatch) => void, enabled: boolean) {
  const tried = useRef(new Set<string>());
  const running = useRef(false);

  useEffect(() => {
    if (!enabled || running.current) return;
    const key = (b: Book) => `${b.id}|${b.coverUrl ?? ''}|${b.coverCheckedAt ?? ''}|${b.pagesCheckedAt ?? ''}`;
    const needsPages = (b: Book) => b.pageCount === null && !b.pagesCheckedAt;
    const due = (b: Book) =>
      !tried.current.has(key(b)) &&
      ((!b.coverUrl && (!b.coverCheckedAt || Date.now() - Date.parse(b.coverCheckedAt) > RETRY_AFTER_MS)) ||
        (b.coverUrl && b.coverColors === null) ||
        needsPages(b));
    const queue = books.filter(due);
    if (!queue.length) return;
    running.current = true;
    void (async () => {
      for (const b of queue) {
        tried.current.add(key(b));
        try {
          if (needsPages(b)) {
            updateBook(b.id, { pageCount: await findOpenLibraryPages(b.title, b.author), pagesCheckedAt: new Date().toISOString() });
          }
          const wantsCover = !b.coverUrl && (!b.coverCheckedAt || Date.now() - Date.parse(b.coverCheckedAt) > RETRY_AFTER_MS);
          if (!wantsCover && !(b.coverUrl && b.coverColors === null)) continue;
          let url = b.coverUrl;
          if (!url) {
            url = await findOpenLibraryCover(b.title, b.author);
            updateBook(b.id, { coverUrl: url, coverCheckedAt: new Date().toISOString() });
          }
          if (url) updateBook(b.id, { coverColors: (await coverColors(url)) ?? [] });
        } catch {
          // Offline or the lookup failed: try again on a later visit.
          tried.current.delete(key(b));
          break;
        }
      }
      running.current = false;
    })();
  }, [books, updateBook, enabled]);
}
