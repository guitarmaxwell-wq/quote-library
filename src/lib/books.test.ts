import { describe, expect, it } from 'vitest';
import { combineBooks, visibleLibrary } from './books';
import { applyMerge, mergeImport } from './merge';
import { parseClippings } from './parser';
import type { Library } from './types';

const SEP = '==========';
const entry = (title: string, meta: string, body: string) => `${title}\n${meta}\n\n${body}\n${SEP}\n`;

let n = 0;
const opts = { now: '2026-12-01T00:00:00.000Z', newId: () => `id-${++n}` };
const empty: Library = { books: [], quotes: [] };

function importText(lib: Library, text: string, hide: Set<string> = new Set()) {
  const m = mergeImport(lib, parseClippings(text), opts);
  return { m, lib: applyMerge(lib, m, hide) };
}

// Two editions of the same novel. Their locations overlap but are unrelated passages.
const WRONG = 'Anna Karenina (Wrong Translation) (Tolstoy, Leo)';
const RIGHT = 'Anna Karenina (Tolstoy, Leo)';
const wrong1 = entry(WRONG, '- Your Highlight | Location 10-14 | Added on Monday, January 5, 2026 9:00:00 AM', 'Happy families are all alike (wrong edition).');
const right1 = entry(RIGHT, '- Your Highlight | Location 10-14 | Added on Monday, February 2, 2026 9:00:00 AM', 'All happy families are alike; each unhappy family is unhappy in its own way.');
const right2 = entry(RIGHT, '- Your Highlight | Location 900-904 | Added on Monday, March 2, 2026 9:00:00 AM', 'A later passage.');
const other = entry('Atomic Habits (James Clear)', '- Your Highlight | Location 5-6 | Added on Monday, January 5, 2026 9:00:00 AM', 'Not fiction.');

function combined() {
  const { lib } = importText(empty, wrong1 + right1);
  const keep = lib.books.find((b) => b.title === 'Anna Karenina')!;
  const wrong = lib.books.find((b) => b.title !== 'Anna Karenina')!;
  return { lib: combineBooks(lib, keep.id, wrong.id), keep, wrong };
}

describe('combineBooks', () => {
  it('moves the other edition\'s quotes into one book and removes the other book', () => {
    const { lib, keep } = combined();
    expect(lib.books).toHaveLength(1);
    expect(lib.quotes).toHaveLength(2);
    expect(lib.quotes.every((q) => q.bookId === keep.id)).toBe(true);
    expect(lib.books[0].sourceKeys).toHaveLength(2);
  });

  it('keeps each quote\'s original edition', () => {
    const { lib } = combined();
    expect(lib.quotes.map((q) => q.sourceKey.split('\n')[0]).sort()).toEqual([
      'Anna Karenina',
      'Anna Karenina (Wrong Translation)',
    ]);
  });

  it('re-importing after combining changes nothing and creates no new book', () => {
    const { lib } = combined();
    const again = importText(lib, wrong1 + right1);
    expect(again.m).toEqual({ newBooks: [], inserts: [], updates: [], unchanged: 2 });
  });

  it('new highlights from either edition land in the combined book', () => {
    const { lib, keep } = combined();
    const wrong2 = entry(WRONG, '- Your Highlight | Location 500-501 | Added on Monday, January 6, 2026 9:00:00 AM', 'Another early one.');
    const after = importText(lib, wrong1 + wrong2 + right1 + right2);
    expect(after.m.newBooks).toHaveLength(0);
    expect(after.m.inserts.map((q) => q.bookId)).toEqual([keep.id, keep.id]);
  });

  it('does not confuse overlapping locations from different editions', () => {
    const { lib } = combined();
    // Both editions have a highlight at 10-14; neither should overwrite the other.
    const after = importText(lib, wrong1 + right1);
    expect(after.lib.quotes.map((q) => q.text).sort()).toEqual(
      lib.quotes.map((q) => q.text).sort(),
    );
  });
});

describe('hidden books', () => {
  it('new books unticked at import are stored hidden, with their quotes', () => {
    const run = mergeImport(empty, parseClippings(other), opts);
    const lib = applyMerge(empty, run, new Set([run.newBooks[0].id]));
    expect(lib.books[0].hidden).toBe(true);
    expect(lib.quotes).toHaveLength(1);
  });

  it('new books are shown by default', () => {
    expect(importText(empty, other).lib.books[0].hidden).toBe(false);
  });

  it('stay hidden on re-import', () => {
    const run = mergeImport(empty, parseClippings(other + right1), opts);
    const habits = run.newBooks.find((b) => b.title === 'Atomic Habits')!;
    const lib = applyMerge(empty, run, new Set([habits.id]));
    const again = importText(lib, other + right1);
    expect(again.m.newBooks).toHaveLength(0);
    expect(again.lib.books.find((b) => b.id === habits.id)!.hidden).toBe(true);
  });

  it('are left out of the visible library', () => {
    const run = mergeImport(empty, parseClippings(other + right1), opts);
    const habits = run.newBooks.find((b) => b.title === 'Atomic Habits')!;
    const visible = visibleLibrary(applyMerge(empty, run, new Set([habits.id])));
    expect(visible.books.map((b) => b.title)).toEqual(['Anna Karenina']);
    expect(visible.quotes).toHaveLength(1);
  });
});
