import { describe, expect, it } from 'vitest';
import { moveTo, positionChanges, publisherOf, shelfOrder, shelfRows, spineWidth } from './shelf';
import type { Book } from './types';

const book = (id: string, author: string | null, shelfPosition: number | null = null): Book => ({
  id,
  title: id,
  author,
  createdAt: '',
  hidden: false,
  sourceKeys: [],
  translators: [],
  coverUrl: null,
  coverColors: null,
  coverCheckedAt: null,
  notes: [],
  finishedOn: [],
  pageCount: null,
  pagesCheckedAt: null,
  shelfPosition,
});

describe('shelf order', () => {
  it('puts placed books first by position, then the rest by author surname', () => {
    const books = [book('a', 'Leo Tolstoy'), book('b', 'Alexandre Dumas', 1), book('c', 'Hal Elrod', 0), book('d', 'Fyodor Dostoevsky')];
    expect(shelfOrder(books).map((b) => b.id)).toEqual(['c', 'b', 'd', 'a']);
  });

  it('moves a book to another spot, including swapping two', () => {
    expect(moveTo(['x', 'y'], 'x', 1)).toEqual(['y', 'x']);
    expect(moveTo(['a', 'b', 'c', 'd'], 'd', 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveTo(['a', 'b', 'c'], 'a', 99)).toEqual(['b', 'c', 'a']);
  });

  it('saves only the positions that changed', () => {
    const books = [book('x', null, 0), book('y', null, 1), book('z', null, null)];
    expect(positionChanges(books, ['y', 'x', 'z'])).toEqual([
      { id: 'y', shelfPosition: 0 },
      { id: 'x', shelfPosition: 1 },
      { id: 'z', shelfPosition: 2 },
    ]);
    expect(positionChanges(books, ['x', 'y'])).toEqual([]);
  });
});

describe('spines and shelves', () => {
  it('makes longer books thicker, within limits', () => {
    expect(spineWidth(176)).toBeLessThan(spineWidth(810));
    expect(spineWidth(810)).toBeLessThan(spineWidth(1156));
    expect(spineWidth(10)).toBe(32);
    expect(spineWidth(5000)).toBe(96);
  });

  it('finds the publisher in the title notes only', () => {
    expect(publisherOf("Anna Karenina (Oprah's Book Club) (Penguin Classics Deluxe Edition)")).toBe('Penguin');
    expect(publisherOf('The Idiot (Vintage Classics)')).toBe('Vintage');
    expect(publisherOf('A TREE GROWS IN BROOKLYN')).toBeNull();
    expect(publisherOf('The Penguin Lessons')).toBeNull();
  });

  it('fills a shelf before starting the next, left to right', () => {
    expect(shelfRows([40, 40, 40, 40], (w) => w, 100)).toEqual([[40, 40], [40, 40]]);
    expect(shelfRows([40, 40], (w) => w, 400)).toEqual([[40, 40]]);
  });
});
