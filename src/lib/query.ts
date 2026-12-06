import { pageSortValue } from './parser';
import { dateValue } from './similarity';
import type { Book, Quote } from './types';

/** Combinable. `author: ''` means "Unknown author". Subjects aren't filters; they feed search. */
export interface Filters {
  author?: string;
  bookId?: string;
}

export type SortKey = 'newest' | 'oldest' | 'book' | 'title';

export const SORT_LABELS: Record<SortKey, string> = {
  newest: 'Newest',
  oldest: 'Oldest',
  book: 'Book order',
  title: 'Title A–Z',
};

export const displayTag = (t: string) => t.replace(/[-_]+/g, ' ');
export const authorLabel = (a: string | null) => a ?? 'Unknown author';

/** "free will, #suffering" → ["free-will", "suffering"] */
export function parseSubjectsInput(s: string): string[] {
  const out: string[] = [];
  for (const part of s.split(/[,#\n]/)) {
    const t = part.trim().toLowerCase().replace(/\s+/g, '-');
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}

const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filterQuotes(
  quotes: Quote[],
  booksById: Map<string, Book>,
  query: string,
  filters: Filters,
  sort: SortKey,
): Quote[] {
  const tokens = fold(query).split(/\s+/).map((t) => t.replace(/^#/, '')).filter(Boolean);

  const result = quotes.filter((q) => {
    const book = booksById.get(q.bookId);
    if (filters.bookId && q.bookId !== filters.bookId) return false;
    if (filters.author !== undefined && (book?.author ?? '') !== filters.author) return false;
    if (!tokens.length) return true;
    const tags = [...q.subjects, ...(q.autoSubjects ?? [])];
    const hay = fold(
      [q.text, q.title ?? '', book?.title ?? '', book?.author ?? '', tags.join(' '), tags.map(displayTag).join(' '), q.personalNote ?? ''].join(' '),
    );
    // "kings" also finds "king": try the singular of plural-looking words.
    return tokens.every((t) => hay.includes(t) || (t.length > 3 && t.endsWith('s') && hay.includes(t.slice(0, -1))));
  });

  const loc = (q: Quote) => q.locationStart ?? pageSortValue(q.page);
  const cmp: Record<SortKey, (a: Quote, b: Quote) => number> = {
    newest: (a, b) => dateValue(b.highlightedAt) - dateValue(a.highlightedAt),
    oldest: (a, b) => dateValue(a.highlightedAt) - dateValue(b.highlightedAt),
    // Locations only make sense within one edition, so a combined book lists edition by edition.
    book: (a, b) =>
      (booksById.get(a.bookId)?.title ?? '').localeCompare(booksById.get(b.bookId)?.title ?? '') ||
      a.sourceKey.localeCompare(b.sourceKey) ||
      loc(a) - loc(b),
    title: (a, b) => {
      if (!a.title !== !b.title) return a.title ? -1 : 1; // untitled last
      return (a.title ?? '').localeCompare(b.title ?? '');
    },
  };
  return result.sort(cmp[sort]);
}

export function countBy<T>(items: T[], keys: (t: T) => string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const it of items) for (const k of keys(it)) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
}
