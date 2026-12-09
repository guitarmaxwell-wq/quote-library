import { describe, expect, it } from 'vitest';
import { diffLibraries, fromBookRow, fromQuoteRow, isEmptyDiff, mergeLocalInto, toBookRow, toQuoteRow } from './cloud';
import { applyMerge, mergeImport } from './merge';
import { parseClippings } from './parser';
import { readFileSync } from 'node:fs';
import type { Library } from './types';

const empty: Library = { books: [], quotes: [] };
let n = 0;
const lib = applyMerge(
  empty,
  mergeImport(empty, parseClippings(readFileSync('fixtures/sample-clippings.txt', 'utf8')), {
    now: '2026-12-01T00:00:00.000Z',
    newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  }),
);

describe('row mapping', () => {
  it('round-trips books and quotes unchanged', () => {
    for (const b of lib.books) expect(fromBookRow(toBookRow(b))).toEqual(b);
    const q = { ...lib.quotes[0], marks: [{ start: 0, end: 4, text: 'I am' }], favorite: true, page: 'xxvi' };
    expect(fromQuoteRow(toQuoteRow(q))).toEqual(q);
  });
  it('never sends user_id (the database fills it in)', () => {
    expect(toQuoteRow(lib.quotes[0])).not.toHaveProperty('user_id');
    expect(toBookRow(lib.books[0])).not.toHaveProperty('user_id');
  });
});

describe('diffLibraries', () => {
  it('finds nothing when nothing changed', () => {
    expect(isEmptyDiff(diffLibraries(lib, { ...lib }))).toBe(true);
  });
  it('sends only the edited quote', () => {
    const edited = { ...lib, quotes: lib.quotes.map((q, i) => (i === 2 ? { ...q, title: 'New' } : q)) };
    const d = diffLibraries(lib, edited);
    expect(d.upsertQuotes.map((q) => q.title)).toEqual(['New']);
    expect(d.upsertBooks).toEqual([]);
  });
  it('finds new and removed rows', () => {
    const removed = { books: lib.books.slice(1), quotes: lib.quotes.filter((q) => q.bookId !== lib.books[0].id) };
    const d = diffLibraries(lib, removed);
    expect(d.deleteBookIds).toEqual([lib.books[0].id]);
    expect(d.deleteQuoteIds.length).toBeGreaterThan(0);
    expect(diffLibraries(empty, lib).upsertQuotes).toHaveLength(lib.quotes.length);
  });
});

describe('mergeLocalInto', () => {
  it('moves everything into an empty account', () => {
    expect(mergeLocalInto(empty, lib)).toEqual(lib);
  });
  it('joins a browser book with the same title and author into the account book', () => {
    const accountBook = { ...lib.books[0], id: 'account-book' };
    const account: Library = { books: [accountBook], quotes: [] };
    const merged = mergeLocalInto(account, lib);
    expect(merged.books.filter((b) => b.title === accountBook.title)).toHaveLength(1);
    expect(merged.quotes.filter((q) => q.bookId === lib.books[0].id)).toHaveLength(0);
    expect(merged.quotes.filter((q) => q.bookId === 'account-book').length).toBeGreaterThan(0);
  });
  it('does not duplicate quotes already in the account', () => {
    expect(mergeLocalInto(lib, lib).quotes).toHaveLength(lib.quotes.length);
  });
});
