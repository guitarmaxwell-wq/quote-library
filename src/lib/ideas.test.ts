import { describe, expect, it } from 'vitest';
import { ideaLabel, linkQuotes, quotesInIdea, renameIdea, unlinkQuote } from './ideas';
import type { Library, Quote } from './types';

const quote = (id: string, title: string | null = null): Quote =>
  ({ id, bookId: 'b', title, ideaIds: [], text: id, updatedAt: '' }) as unknown as Quote;
const lib = (): Library => ({ books: [], quotes: [quote('a', 'Dark waters'), quote('b', 'Deepest sorrow'), quote('c'), quote('d')], ideas: [] });
const ids = (l: Library, idea: string) => quotesInIdea(l.quotes, idea).map((q) => q.id);

describe('ideas', () => {
  it('links two quotes into a new idea', () => {
    const l = linkQuotes(lib(), 'a', 'b', undefined, 'i1');
    expect(l.ideas!.map((i) => i.id)).toEqual(['i1']);
    expect(ids(l, 'i1')).toEqual(['a', 'b']);
  });

  it('adds a third quote to the same idea, and a quote can share another idea', () => {
    let l = linkQuotes(lib(), 'a', 'b', undefined, 'i1');
    l = linkQuotes(l, 'b', 'c', 'i1');
    expect(ids(l, 'i1')).toEqual(['a', 'b', 'c']);
    l = linkQuotes(l, 'a', 'd', undefined, 'i2');
    expect(l.quotes.find((q) => q.id === 'a')!.ideaIds).toEqual(['i1', 'i2']);
    expect(linkQuotes(l, 'a', 'c', 'i1')).toEqual(l);
  });

  it('removes an idea once fewer than two quotes are left in it', () => {
    let l = linkQuotes(lib(), 'a', 'b', undefined, 'i1');
    l = linkQuotes(l, 'a', 'c', 'i1');
    l = unlinkQuote(l, 'c', 'i1');
    expect(ids(l, 'i1')).toEqual(['a', 'b']);
    l = unlinkQuote(l, 'b', 'i1');
    expect(l.ideas).toEqual([]);
    expect(l.quotes.every((q) => q.ideaIds.length === 0)).toBe(true);
  });

  it('is called by its name, or by its quotes', () => {
    let l = linkQuotes(lib(), 'a', 'b', undefined, 'i1');
    expect(ideaLabel(l.ideas![0], l.quotes, new Map())).toBe('Dark waters · Deepest sorrow');
    l = renameIdea(l, 'i1', '  Light needs darkness ');
    expect(ideaLabel(l.ideas![0], l.quotes, new Map())).toBe('Light needs darkness');
    expect(renameIdea(l, 'i1', ' ').ideas![0].name).toBeNull();
  });
});
