import { describe, expect, it } from 'vitest';
import { addMark, reanchorMarks, removeMark, segments, toggleMark, type Mark } from './marks';
import { applyMerge, mergeImport } from './merge';
import { parseClippings } from './parser';
import type { Library } from './types';

const T = 'Hatred is blind and anger deaf: the one who pours himself a cup of vengeance is likely to drink a bitter draught.';
const at = (s: string) => T.indexOf(s);

describe('addMark', () => {
  it('marks the selected words, trimming spaces', () => {
    // Selection starts on the space before "anger" (the next character after "deaf" is a colon).
    const m = addMark([], T, at('anger') - 1, at('anger') + 'anger deaf'.length);
    expect(m).toEqual([{ start: at('anger'), end: at('anger') + 10, text: 'anger deaf' }]);
  });
  it('joins overlapping and touching marks', () => {
    let m = addMark([], T, at('Hatred'), at('Hatred') + 'Hatred is'.length);
    m = addMark(m, T, at('is blind'), at('is blind') + 'is blind'.length);
    expect(m).toHaveLength(1);
    expect(m[0].text).toBe('Hatred is blind');
  });
  it('keeps separate marks separate, in order', () => {
    let m = addMark([], T, at('vengeance'), at('vengeance') + 9);
    m = addMark(m, T, at('Hatred'), at('Hatred') + 6);
    expect(m.map((x) => x.text)).toEqual(['Hatred', 'vengeance']);
  });
  it('ignores an all-whitespace selection', () => {
    expect(addMark([], 'a   b', 1, 4)).toEqual([]);
  });
});

describe('segments', () => {
  it('splits text into marked and unmarked runs that rebuild the text', () => {
    const marks = addMark(addMark([], T, at('Hatred'), at('Hatred') + 6), T, at('bitter'), at('bitter') + 6);
    const segs = segments(T, marks);
    expect(segs.map((s) => s.text).join('')).toBe(T);
    expect(segs.filter((s) => s.mark >= 0).map((s) => s.text)).toEqual(['Hatred', 'bitter']);
  });
  it('ignores marks that no longer fit the text', () => {
    expect(segments('short', [{ start: 2, end: 40, text: 'x' }])).toEqual([{ text: 'short', mark: -1 }]);
  });
});

describe('toggleMark (un-highlighting)', () => {
  const full = addMark([], T, at('Hatred'), at('Hatred') + 'Hatred is blind and anger deaf'.length);
  it('shortens a highlight when the end is selected again', () => {
    const m = toggleMark(full, T, at('and anger'), at('anger deaf') + 'anger deaf'.length);
    expect(m.map((x) => x.text)).toEqual(['Hatred is blind']);
  });
  it('splits a highlight when its middle is selected again', () => {
    const m = toggleMark(full, T, at('blind'), at('blind') + 5);
    expect(m.map((x) => x.text)).toEqual(['Hatred is', 'and anger deaf']);
  });
  it('removes a highlight entirely when all of it is selected', () => {
    expect(toggleMark(full, T, at('Hatred') - 0, at('deaf') + 4)).toEqual([]);
  });
  it('still highlights when the selection includes unhighlighted words', () => {
    const m = toggleMark(full, T, at('deaf'), at('the one') + 7);
    expect(m.map((x) => x.text)).toEqual(['Hatred is blind and anger deaf: the one']);
  });
  it('positions stay true to the text after a split', () => {
    const m = toggleMark(full, T, at('blind'), at('blind') + 5);
    for (const x of m) expect(T.slice(x.start, x.end)).toBe(x.text);
  });
});

describe('removeMark', () => {
  it('removes one mark', () => {
    const m: Mark[] = [{ start: 0, end: 1, text: 'H' }, { start: 3, end: 4, text: 'r' }];
    expect(removeMark(m, 0)).toEqual([{ start: 3, end: 4, text: 'r' }]);
  });
});

describe('reanchorMarks', () => {
  it('moves marks with their words when text is added before them', () => {
    const m = addMark([], T, at('vengeance'), at('vengeance') + 9);
    const longer = 'Beware. ' + T;
    expect(reanchorMarks(m, longer)).toEqual([{ start: longer.indexOf('vengeance'), end: longer.indexOf('vengeance') + 9, text: 'vengeance' }]);
  });
  it('drops marks whose words are gone', () => {
    const m = addMark([], T, at('vengeance'), at('vengeance') + 9);
    expect(reanchorMarks(m, 'Something else entirely.')).toEqual([]);
  });
  it('keeps marks on their words when missing spaces are put back', () => {
    const text = 'There had to bethe dark and muddywaters so that the sun could shine.';
    const m = addMark([], text, text.indexOf('bethe'), text.indexOf('muddywaters') + 11);
    const fixed = 'There had to be the dark and muddy waters so that the sun could shine.';
    expect(reanchorMarks(m, fixed)).toEqual([{ start: fixed.indexOf('be the'), end: fixed.indexOf('waters') + 6, text: 'be the dark and muddy waters' }]);
  });
});

describe('import keeps marks', () => {
  const entry = (loc: string, date: string, body: string) =>
    `B (A)\n- Your Highlight | Location ${loc} | Added on ${date}\n\n${body}\n==========\n`;
  const opts = { now: '2026-12-01T00:00:00.000Z', newId: (() => { let n = 0; return () => `id-${++n}`; })() };

  it('new quotes start unmarked; an extended highlight keeps its marks on the same words', () => {
    const v1 = entry('10-12', 'Monday, January 5, 2026 9:00:00 AM', 'Hatred is blind and anger deaf.');
    const v2 = entry('8-12', 'Tuesday, January 6, 2026 9:00:00 AM', 'He said: Hatred is blind and anger deaf.');
    const empty: Library = { books: [], quotes: [] };
    const a = applyMerge(empty, mergeImport(empty, parseClippings(v1), opts));
    expect(a.quotes[0].marks).toEqual([]);
    const text = a.quotes[0].text;
    const marked: Library = { ...a, quotes: [{ ...a.quotes[0], marks: addMark([], text, text.indexOf('blind'), text.indexOf('blind') + 5) }] };
    const b = applyMerge(marked, mergeImport(marked, parseClippings(v1 + v2), opts));
    const q = b.quotes[0];
    expect(q.text).toBe('He said: Hatred is blind and anger deaf.');
    expect(q.text.slice(q.marks[0].start, q.marks[0].end)).toBe('blind');
  });
});
