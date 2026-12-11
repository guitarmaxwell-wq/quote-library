// The Browse shelf: the order I arranged books in, spine thickness from page count, and how
// spines fill shelves.
import type { Book } from './types';

const surname = (author: string | null) => (author ? author.replace(/,.*$/, '').trim().split(' ').pop()! : '￿');

/**
 * Books in shelf order: the ones I've placed by their position, then any not yet placed (new
 * imports) after them, by author surname and title.
 */
export function shelfOrder(books: Book[]): Book[] {
  const placed = books.filter((b) => b.shelfPosition !== null).sort((a, b) => a.shelfPosition! - b.shelfPosition!);
  const rest = books
    .filter((b) => b.shelfPosition === null)
    .sort((a, b) => surname(a.author).localeCompare(surname(b.author)) || a.title.localeCompare(b.title));
  return [...placed, ...rest];
}

/** The order with `id` moved to `index` (an index among the other books). */
export function moveTo(ids: string[], id: string, index: number): string[] {
  const others = ids.filter((x) => x !== id);
  const i = Math.max(0, Math.min(index, others.length));
  return [...others.slice(0, i), id, ...others.slice(i)];
}

/** Position changes needed to save an order: only books whose position differs. */
export function positionChanges(books: Book[], ids: string[]): { id: string; shelfPosition: number }[] {
  const byId = new Map(books.map((b) => [b.id, b]));
  return ids.flatMap((id, i) => (byId.get(id) && byId.get(id)!.shelfPosition !== i ? [{ id, shelfPosition: i }] : []));
}

/**
 * Spine thickness in pixels: grows with page count (unknown counts as a 350-page book). The
 * thinnest still fits a title on two lines.
 */
export function spineWidth(pageCount: number | null): number {
  const pages = pageCount ?? 350;
  return Math.round(Math.max(32, Math.min(96, 16 + pages * 0.06)));
}

const PUBLISHERS: [RegExp, string][] = [
  [/\bpenguin\b/i, 'Penguin'],
  [/\bpuffin\b/i, 'Puffin'],
  [/\bvintage\b/i, 'Vintage'],
  [/\boxford\b/i, 'Oxford'],
  [/\bmodern library\b/i, 'Modern Library'],
  [/\beveryman/i, 'Everyman'],
  [/\bwordsworth\b/i, 'Wordsworth'],
  [/\bsignet\b/i, 'Signet'],
  [/\bbantam\b/i, 'Bantam'],
  [/\bpicador\b/i, 'Picador'],
  [/\bnorton\b/i, 'Norton'],
  [/\bfolio\b/i, 'Folio'],
  [/\bdover\b/i, 'Dover'],
  [/\bharper/i, 'Harper'],
  [/\bscribner\b/i, 'Scribner'],
  [/\bknopf\b/i, 'Knopf'],
];

/** The publisher named in a Kindle title's bracketed notes ("(Penguin Classics)" → "Penguin"), if any. */
export function publisherOf(title: string): string | null {
  const notes = [...title.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)].map((m) => m[1] ?? m[2]).join(' ');
  return PUBLISHERS.find(([re]) => re.test(notes))?.[1] ?? null;
}

/** Spine height: varies a little by title so the shelf isn't a flat row. */
export function spineHeight(title: string): number {
  let h = 0;
  for (const ch of title) h = (h * 33 + ch.charCodeAt(0)) | 0;
  return 200 + (Math.abs(h) % 5) * 10;
}

/** Splits books into shelves, left to right, starting a new shelf only when the next spine won't fit. */
export function shelfRows<T>(items: T[], widthOf: (item: T) => number, shelfWidth: number, gap = 3): T[][] {
  const rows: T[][] = [];
  let row: T[] = [];
  let used = 0;
  for (const item of items) {
    const w = widthOf(item) + gap;
    if (row.length && used + w > shelfWidth) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(item);
    used += w;
  }
  if (row.length) rows.push(row);
  return rows;
}
