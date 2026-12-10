import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyMerge, mergeImport } from './merge';
import { visibleLibrary } from './books';
import { parseClippings } from './parser';
import type { Library } from './types';

const SEP = '==========';
const entry = (title: string, meta: string, body: string) => `${title}\n${meta}\n\n${body}\n${SEP}\n`;

let n = 0;
const opts = { now: '2026-12-01T00:00:00.000Z', newId: () => `id-${++n}` };
const empty: Library = { books: [], quotes: [] };
const fixture = readFileSync('fixtures/sample-clippings.txt', 'utf8');

function importText(lib: Library, text: string) {
  const m = mergeImport(lib, parseClippings(text), opts);
  return { m, lib: applyMerge(lib, m) };
}

describe('mergeImport', () => {
  it('inserts everything into an empty library', () => {
    const { m } = importText(empty, fixture);
    expect(m.newBooks).toHaveLength(6);
    expect(m.inserts).toHaveLength(9);
    expect(m.updates).toHaveLength(0);
    expect(m.unchanged).toBe(0);
  });

  it('re-importing the same file changes nothing', () => {
    const first = importText(empty, fixture);
    const second = importText(first.lib, fixture);
    expect(second.m).toEqual({ newBooks: [], inserts: [], updates: [], unchanged: 9 });
    expect(second.lib).toEqual(first.lib);
  });

  it('a removed quote stays removed when the same file is imported again', () => {
    const first = importText(empty, fixture);
    const gone = first.lib.quotes[0];
    const edited: Library = { ...first.lib, quotes: first.lib.quotes.map((q) => (q.id === gone.id ? { ...q, removed: true } : q)) };
    const again = importText(edited, fixture);
    expect(again.m.inserts).toHaveLength(0);
    expect(again.lib.quotes.find((q) => q.id === gone.id)?.removed).toBe(true);
    expect(visibleLibrary(again.lib).quotes.some((q) => q.id === gone.id)).toBe(false);
    expect(visibleLibrary(again.lib).quotes).toHaveLength(8);
  });

  it('updates text and location when a highlight is extended later, keeping the id', () => {
    const v1 = entry('B (A)', '- Your Highlight | Location 10-12 | Added on Monday, January 5, 2026 9:00:00 AM', 'Short');
    const v2 = entry('B (A)', '- Your Highlight | Location 10-15 | Added on Tuesday, January 6, 2026 9:00:00 AM', 'Short, now longer');
    const a = importText(empty, v1);
    const id = a.lib.quotes[0].id;
    const b = importText(a.lib, v1 + v2); // Kindle appends; the old entry stays in the file
    expect(b.m.inserts).toHaveLength(0);
    expect(b.m.updates).toHaveLength(1);
    expect(b.lib.quotes).toHaveLength(1);
    expect(b.lib.quotes[0]).toMatchObject({ id, text: 'Short, now longer', locationEnd: 15 });
  });

  it('clears auto tags when the text changes, so the new text gets re-tagged', () => {
    const v1 = entry('B (A)', '- Your Highlight | Location 10-12 | Added on Monday, January 5, 2026 9:00:00 AM', 'Short');
    const v2 = entry('B (A)', '- Your Highlight | Location 10-15 | Added on Tuesday, January 6, 2026 9:00:00 AM', 'Short, now longer');
    const a = importText(empty, v1);
    expect(a.lib.quotes[0].autoSubjects).toBeNull(); // new quotes start untagged
    const tagged: Library = { ...a.lib, quotes: [{ ...a.lib.quotes[0], autoSubjects: ['brevity'] }] };
    expect(importText(tagged, v1).lib.quotes[0].autoSubjects).toEqual(['brevity']); // unchanged → kept
    expect(importText(tagged, v1 + v2).lib.quotes[0].autoSubjects).toBeNull(); // extended → re-tag
  });

  it('does not overwrite with an older version', () => {
    const newer = entry('B (A)', '- Your Highlight | Location 10-15 | Added on Tuesday, January 6, 2026 9:00:00 AM', 'Newer text');
    const older = entry('B (A)', '- Your Highlight | Location 10-12 | Added on Monday, January 5, 2026 9:00:00 AM', 'Older');
    const a = importText(empty, newer);
    const b = importText(a.lib, older);
    expect(b.m.updates).toHaveLength(0);
    expect(b.lib.quotes[0].text).toBe('Newer text');
  });

  it('never overwrites title/subjects/favorite I edited in the app', () => {
    const hl = entry('B (A)', '- Your Highlight | Location 10-12 | Added on Monday, January 5, 2026 9:00:00 AM', 'Q');
    const note1 = entry('B (A)', '- Your Note | Location 12 | Added on Monday, January 5, 2026 9:01:00 AM', 'Kindle Title #k1');
    const note2 = entry('B (A)', '- Your Note | Location 12 | Added on Monday, January 5, 2026 9:30:00 AM', 'Newer Kindle Title #k2');

    const a = importText(empty, hl + note1);
    const q = a.lib.quotes[0];
    const edited: Library = {
      ...a.lib,
      quotes: [{ ...q, title: 'My Title', titleEdited: true, favorite: true, personalNote: 'thoughts' }],
    };
    const b = importText(edited, hl + note1 + note2);
    expect(b.lib.quotes[0]).toMatchObject({
      title: 'My Title', // edited → kept
      subjects: ['k2'], // not edited → refreshed from the newer note
      favorite: true,
      personalNote: 'thoughts',
      kindleNoteRaw: 'Newer Kindle Title #k2',
    });
  });

  it('adds a title when a note is written after the highlight was imported', () => {
    const hl = entry('B (A)', '- Your Highlight | Location 10-12 | Added on Monday, January 5, 2026 9:00:00 AM', 'Q');
    const note = entry('B (A)', '- Your Note | Location 12 | Added on Friday, January 9, 2026 9:00:00 AM', 'Late Title #t');
    const a = importText(empty, hl);
    expect(a.lib.quotes[0].title).toBeNull();
    const b = importText(a.lib, hl + note);
    expect(b.lib.quotes[0]).toMatchObject({ title: 'Late Title', subjects: ['t'] });
  });

  it('matches page-only highlights by text similarity', () => {
    const v1 = entry('M (A)', '- Your Highlight on page 3 | Added on Monday, January 5, 2026 9:00:00 AM', 'Very little is needed to make a happy');
    const v2 = entry('M (A)', '- Your Highlight on page 3 | Added on Tuesday, January 6, 2026 9:00:00 AM', 'Very little is needed to make a happy life.');
    const a = importText(empty, v1);
    const b = importText(a.lib, v2);
    expect(b.m.inserts).toHaveLength(0);
    expect(b.lib.quotes[0].text).toBe('Very little is needed to make a happy life.');
  });

  it('adds new highlights from a later file to the existing book', () => {
    const a = importText(empty, fixture);
    const more = entry('Meditations (Marcus Aurelius)', '- Your Highlight | Location 2000-2002 | Added on Monday, December 1, 2026 9:00:00 AM', 'New one');
    const b = importText(a.lib, fixture + more);
    expect(b.m.newBooks).toHaveLength(0);
    expect(b.m.inserts).toHaveLength(1);
    expect(b.m.unchanged).toBe(9);
  });
});
