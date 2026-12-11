import { describe, expect, it } from 'vitest';
import { joinNames, splitAuthors } from './authors';
import { diffLibraries, fromBookRow, fromQuoteRow, isEmptyDiff, mergeLocalInto, toBookRow, toQuoteRow } from './cloud';
import { upgradeLibrary } from './store';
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

describe('authors', () => {
  it('splits the main author from translators, keeping name suffixes', () => {
    expect(splitAuthors('Leo Tolstoy, Richard Pevear, Larissa Volokhonsky')).toEqual({
      author: 'Leo Tolstoy',
      translators: ['Richard Pevear', 'Larissa Volokhonsky'],
    });
    expect(splitAuthors('Martin Luther King, Jr.')).toEqual({ author: 'Martin Luther King, Jr.', translators: [] });
    expect(splitAuthors(null)).toEqual({ author: null, translators: [] });
    expect(joinNames(['Richard Pevear', 'Larissa Volokhonsky'])).toBe('Richard Pevear and Larissa Volokhonsky');
  });
  it('new books from an import are stored with the main author only', () => {
    const anna = parseClippings(
      'Anna Karenina (Tolstoy, Leo; Pevear, Richard; Volokhonsky, Larissa)\n- Your Highlight | Location 1-2 | Added on Monday, January 5, 2026 9:00:00 AM\n\nHappy families.\n==========\n',
    );
    const m = mergeImport(empty, anna);
    expect(m.newBooks[0]).toMatchObject({ author: 'Leo Tolstoy', translators: ['Richard Pevear', 'Larissa Volokhonsky'] });
    // The Kindle edition key still carries the full line, so later imports land in the same book.
    expect(mergeImport(applyMerge(empty, m), anna).newBooks).toHaveLength(0);
  });
  it('upgrades books saved with a combined author string', () => {
    const old = { ...lib.books[0], author: 'Leo Tolstoy, Richard Pevear', translators: null };
    const up = upgradeLibrary({ ...lib, books: [old] });
    expect(up.books[0]).toMatchObject({ author: 'Leo Tolstoy', translators: ['Richard Pevear'] });
    expect(upgradeLibrary(lib)).toBe(lib); // nothing to do: same object, nothing re-saved
  });
});

describe('folders sync', () => {
  it('finds new, changed and removed folders', () => {
    const a = { id: 'f1', name: 'Love', position: 0, createdAt: '2026-12-01T00:00:00.000Z' };
    const b = { id: 'f2', name: 'Style', position: 1, createdAt: '2026-12-01T00:00:00.000Z' };
    const d = diffLibraries({ ...lib, folders: [a] }, { ...lib, folders: [{ ...a, name: 'Loves' }, b] });
    expect(d.upsertFolders.map((f) => f.name)).toEqual(['Loves', 'Style']);
    expect(diffLibraries({ ...lib, folders: [a, b] }, { ...lib, folders: [b] }).deleteFolderIds).toEqual(['f1']);
  });
});

describe('mergeLocalInto', () => {
  it('moves everything into an empty account', () => {
    expect(mergeLocalInto(empty, lib)).toEqual({ ...lib, folders: [], ideas: [] });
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
