import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  bookKey,
  normalizeAuthor,
  pageSortValue,
  parseClippings,
  parseKindleDate,
  parseMetaLine,
  parseNote,
  parseTitleLine,
  romanToInt,
} from './parser';

const SEP = '==========';
function entry(titleLine: string, meta: string, body = ''): string {
  return `${titleLine}\n${meta}\n\n${body}\n${SEP}\n`;
}
const local = (y: number, mo: number, d: number, h: number, mi: number, s = 0) =>
  new Date(y, mo, d, h, mi, s).toISOString();

describe('parseTitleLine', () => {
  it('splits title and author', () => {
    expect(parseTitleLine('Notes from Underground (Fyodor Dostoevsky)')).toEqual({
      title: 'Notes from Underground',
      author: 'Fyodor Dostoevsky',
    });
  });
  it('takes the author from the LAST parentheses', () => {
    expect(parseTitleLine('The Idiot (Penguin Classics) (Fyodor Dostoevsky)')).toEqual({
      title: 'The Idiot (Penguin Classics)',
      author: 'Fyodor Dostoevsky',
    });
  });
  it('normalizes "Last, First"', () => {
    expect(parseTitleLine('The Idiot (Dostoevsky, Fyodor)').author).toBe('Fyodor Dostoevsky');
  });
  it('handles several authors separated by ;', () => {
    expect(parseTitleLine('Federalist (Hamilton, Alexander; Madison, James)').author).toBe(
      'Alexander Hamilton, James Madison',
    );
  });
  it('handles a missing author', () => {
    expect(parseTitleLine('Reading Notes 2026')).toEqual({ title: 'Reading Notes 2026', author: null });
  });
  it('keeps a publisher series in the title when there is no author', () => {
    expect(parseTitleLine('The Idiot (Vintage Classics)  ')).toEqual({ title: 'The Idiot (Vintage Classics)', author: null });
    expect(parseTitleLine('Middlemarch (Penguin Classics)').author).toBeNull();
    expect(parseTitleLine('Walden (Annotated Edition)').author).toBeNull();
  });
  it('still finds the author after a publisher series', () => {
    expect(parseTitleLine('The Count of Monte Cristo (Penguin Classics) (Dumas, Alexandre)')).toEqual({
      title: 'The Count of Monte Cristo (Penguin Classics)',
      author: 'Alexandre Dumas',
    });
  });
  it('handles long titles with parentheses and a colon', () => {
    expect(
      parseTitleLine('The Miracle Morning (Updated and Expanded Edition): The Not-So-Obvious Secret (Before 8AM) (Elrod, Hal)').author,
    ).toBe('Hal Elrod');
  });
  it('does not mistake authors like Wordsworth or Norton for publishers', () => {
    expect(parseTitleLine('Poems (William Wordsworth)').author).toBe('William Wordsworth');
    expect(parseTitleLine('The Borrowers (Norton, Mary)').author).toBe('Mary Norton');
  });
  it('strips a BOM', () => {
    expect(parseTitleLine('﻿Book (A B)').title).toBe('Book');
  });
});

describe('normalizeAuthor', () => {
  it('leaves "First Last" alone', () => expect(normalizeAuthor('Marcus Aurelius')).toBe('Marcus Aurelius'));
  it('does not flip suffixes', () => expect(normalizeAuthor('Martin Luther King, Jr.')).toBe('Martin Luther King, Jr.'));
  it('returns null for empty', () => expect(normalizeAuthor('  ')).toBeNull());
});

describe('parseMetaLine', () => {
  it('reads page, location range and date', () => {
    expect(
      parseMetaLine('- Your Highlight on page 14 | Location 201-204 | Added on Saturday, November 22, 2026 10:41:07 PM'),
    ).toEqual({
      kind: 'highlight',
      page: '14',
      locationStart: 201,
      locationEnd: 204,
      addedAt: local(2026, 10, 22, 22, 41, 7),
    });
  });
  it('reads a single location', () => {
    const m = parseMetaLine('- Your Note on page 14 | Location 204 | Added on Saturday, November 22, 2026 10:41:30 PM');
    expect(m.kind).toBe('note');
    expect([m.locationStart, m.locationEnd]).toEqual([204, 204]);
  });
  it('reads a page-only entry', () => {
    const m = parseMetaLine('- Your Highlight on page 33 | Added on Tuesday, November 25, 2026 7:30:00 AM');
    expect(m.page).toBe('33');
    expect(m.locationStart).toBeNull();
  });
  it('reads a location-only entry (older Kindle wording)', () => {
    const m = parseMetaLine('- Your Highlight at location 880 | Added on Tuesday, November 25, 2026 7:45:00 AM');
    expect(m.page).toBeNull();
    expect(m.locationStart).toBe(880);
  });
  it('expands abbreviated ranges', () => {
    const m = parseMetaLine('- Your Highlight Loc. 1234-56 | Added on Tuesday, November 25, 2026 7:45:00 AM');
    expect([m.locationStart, m.locationEnd]).toEqual([1234, 1256]);
  });
  it('keeps roman-numeral front-matter pages', () => {
    const m = parseMetaLine('- Your Highlight on page xxvi | Location 377-380 | Added on Saturday, July 4, 2026 11:42:45 PM');
    expect(m.page).toBe('xxvi');
    expect([m.locationStart, m.locationEnd]).toEqual([377, 380]);
  });
  it('detects bookmarks', () => {
    expect(parseMetaLine('- Your Bookmark on page 20 | Location 290 | Added on x').kind).toBe('bookmark');
  });
});

describe('page labels', () => {
  it('converts roman numerals', () => {
    expect(romanToInt('xxvi')).toBe(26);
    expect(romanToInt('xliii')).toBe(43);
    expect(romanToInt('xiv')).toBe(14);
    expect(romanToInt('12')).toBeNull();
  });
  it('sorts front matter before page 1', () => {
    const pages = ['2', 'xlv', '1', 'xxvi', null];
    expect([...pages].sort((a, b) => pageSortValue(a) - pageSortValue(b))).toEqual(['xxvi', 'xlv', null, '1', '2']);
  });
});

describe('parseKindleDate', () => {
  it('parses 12 AM / 12 PM correctly', () => {
    expect(parseKindleDate('Monday, January 5, 2026 12:00:00 AM')).toBe(local(2026, 0, 5, 0, 0));
    expect(parseKindleDate('Monday, January 5, 2026 12:30:00 PM')).toBe(local(2026, 0, 5, 12, 30));
  });
  it('parses day-first 24h format', () => {
    expect(parseKindleDate('Saturday, 22 November 2026 22:41:07')).toBe(local(2026, 10, 22, 22, 41, 7));
  });
  it('returns null instead of throwing', () => {
    expect(parseKindleDate('someday, somehow')).toBeNull();
  });
});

describe('parseNote', () => {
  it('extracts title and lowercase tags', () => {
    expect(parseNote("The Underground Man's Spite #free-will #Suffering")).toEqual({
      title: "The Underground Man's Spite",
      subjects: ['free-will', 'suffering'],
    });
  });
  it('finds tags anywhere and dedupes', () => {
    expect(parseNote('#stoicism Morning #stoicism Prep #self_control')).toEqual({
      title: 'Morning Prep',
      subjects: ['stoicism', 'self_control'],
    });
  });
  it('tags only → null title', () => {
    expect(parseNote('#beauty #faith')).toEqual({ title: null, subjects: ['beauty', 'faith'] });
  });
  it('does not treat mid-word # as a tag', () => {
    expect(parseNote('Item C#minor').subjects).toEqual([]);
  });
});

describe('parseClippings', () => {
  it('handles BOM and CRLF line endings', () => {
    const raw =
      '﻿' +
      entry('Book (Ann Author)', '- Your Highlight on page 1 | Location 10-12 | Added on Monday, January 5, 2026 9:00:00 AM', 'Hello.')
        .replace(/\n/g, '\r\n');
    const r = parseClippings(raw);
    expect(r.books).toEqual([{ key: bookKey('Book', 'Ann Author'), title: 'Book', author: 'Ann Author' }]);
    expect(r.quotes[0].text).toBe('Hello.');
  });

  it('keeps internal line breaks and trims', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Highlight on page 1 | Location 1-2 | Added on Monday, January 5, 2026 9:00:00 AM', '  Line one.\n\nLine two.  \n'),
    );
    expect(r.quotes[0].text).toBe('Line one.\n\nLine two.');
  });

  it('skips bookmarks and clipping-limit placeholders, counting them', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Bookmark on page 1 | Location 5 | Added on Monday, January 5, 2026 9:00:00 AM') +
        entry('B (A)', '- Your Highlight on page 2 | Location 9-10 | Added on Monday, January 5, 2026 9:00:00 AM', '<You have reached the clipping limit for this item>'),
    );
    expect(r.quotes).toHaveLength(0);
    expect(r.books).toHaveLength(0);
    expect(r.skipped.bookmarks).toBe(1);
    expect(r.skipped.clippingLimit).toBe(1);
  });

  it('links a note to the highlight containing its location', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Highlight on page 1 | Location 201-204 | Added on Monday, January 5, 2026 9:00:00 AM', 'Quote') +
        entry('B (A)', '- Your Note on page 1 | Location 204 | Added on Monday, January 5, 2026 9:00:30 AM', 'My Title #a-tag'),
    );
    expect(r.quotes).toHaveLength(1);
    expect(r.quotes[0]).toMatchObject({ text: 'Quote', title: 'My Title', subjects: ['a-tag'], kindleNoteRaw: 'My Title #a-tag' });
    expect(r.orphanNotes).toHaveLength(0);
  });

  it('does not link notes across books', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Highlight | Location 201-204 | Added on Monday, January 5, 2026 9:00:00 AM', 'Quote') +
        entry('Other (A)', '- Your Note | Location 204 | Added on Monday, January 5, 2026 9:00:30 AM', 'T'),
    );
    expect(r.orphanNotes).toHaveLength(1);
    expect(r.quotes.find((q) => !q.orphan)!.title).toBeNull();
  });

  it('picks the highlight with the closest end location', () => {
    // Note at 205 is inside both 200-210 and 203-205; 203-205 ends closer.
    const r = parseClippings(
      entry('B (A)', '- Your Highlight | Location 300-310 | Added on Monday, January 5, 2026 9:00:00 AM', 'Far') +
        entry('B (A)', '- Your Highlight | Location 100-105 | Added on Monday, January 5, 2026 9:00:00 AM', 'Near') +
        entry('B (A)', '- Your Note | Location 105 | Added on Monday, January 5, 2026 9:01:00 AM', 'Near title'),
    );
    expect(r.quotes.find((q) => q.text === 'Near')!.title).toBe('Near title');
    expect(r.quotes.find((q) => q.text === 'Far')!.title).toBeNull();
  });

  it('links a page-only note to a highlight on the same page', () => {
    const r = parseClippings(
      entry('M (MA)', '- Your Highlight on page 33 | Added on Tuesday, November 25, 2026 7:30:00 AM', 'Begin the morning') +
        entry('M (MA)', '- Your Note on page 33 | Added on Tuesday, November 25, 2026 7:31:00 AM', 'Morning #stoicism'),
    );
    expect(r.quotes).toHaveLength(1);
    expect(r.quotes[0].title).toBe('Morning');
  });

  it('keeps an unmatched note as a standalone, untitled quote and flags it', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Note on page 70 | Location 1200 | Added on Monday, January 5, 2026 9:00:00 AM', 'Reread this #reread'),
    );
    expect(r.orphanNotes).toHaveLength(1);
    expect(r.quotes[0]).toMatchObject({ text: 'Reread this #reread', title: null, subjects: ['reread'], orphan: true });
  });

  it('keeps only the newest version of an edited highlight', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Highlight | Location 1500-1503 | Added on Monday, November 24, 2026 8:15:00 PM', 'Short') +
        entry('B (A)', '- Your Highlight | Location 1500-1507 | Added on Monday, November 24, 2026 8:16:45 PM', 'Short and extended'),
    );
    expect(r.quotes.map((q) => q.text)).toEqual(['Short and extended']);
    expect(r.quotes[0].locationEnd).toBe(1507);
    expect(r.skipped.duplicates).toBe(1);
  });

  it('keeps the longer text when overlapping highlights have equal dates', () => {
    const d = 'Added on Monday, November 24, 2026 8:15:00 PM';
    const r = parseClippings(
      entry('B (A)', `- Your Highlight | Location 10-14 | ${d}`, 'A much longer version of it') +
        entry('B (A)', `- Your Highlight | Location 10-12 | ${d}`, 'Shorter'),
    );
    expect(r.quotes.map((q) => q.text)).toEqual(['A much longer version of it']);
  });

  it('uses the newest note when a note was edited', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Highlight | Location 450-455 | Added on Sunday, November 23, 2026 9:02:11 AM', 'Q') +
        entry('B (A)', '- Your Note | Location 455 | Added on Sunday, November 23, 2026 9:02:40 AM', 'Old #x') +
        entry('B (A)', '- Your Note | Location 455 | Added on Sunday, November 23, 2026 9:05:02 AM', 'New #y'),
    );
    expect(r.quotes[0]).toMatchObject({ title: 'New', subjects: ['y'] });
    expect(r.skipped.duplicates).toBe(1);
  });

  it('dedupes page-only highlights by text similarity', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Highlight on page 3 | Added on Monday, January 5, 2026 9:00:00 AM', 'Very little is needed to make a happy') +
        entry('B (A)', '- Your Highlight on page 3 | Added on Monday, January 5, 2026 9:01:00 AM', 'Very little is needed to make a happy life.'),
    );
    expect(r.quotes.map((q) => q.text)).toEqual(['Very little is needed to make a happy life.']);
  });

  it('does not crash on unparseable dates or malformed entries', () => {
    const r = parseClippings(
      entry('B (A)', '- Your Highlight | Location 1-2 | Added on someday', 'Text') + `garbage\n${SEP}\n`,
    );
    expect(r.quotes[0].highlightedAt).toBeNull();
    expect(r.skipped.malformed).toBe(1);
  });

  it('parses the sample fixture', () => {
    const r = parseClippings(readFileSync('fixtures/sample-clippings.txt', 'utf8'));
    expect(r.books.map((b) => `${b.title} | ${b.author}`).sort()).toEqual([
      'Meditations | Marcus Aurelius',
      'Notes from Underground | Fyodor Dostoevsky',
      'Reading Notes 2026 | null',
      'Some Essay | Jane Doe',
      'The Federalist Papers | Alexander Hamilton, James Madison, John Jay',
      'The Idiot (Penguin Classics) | Fyodor Dostoevsky',
    ]);
    expect(r.quotes).toHaveLength(9);
    expect(r.orphanNotes.map((q) => q.text)).toEqual(['Come back to the Crystal Palace chapter #reread']);
    expect(r.skipped).toEqual({ bookmarks: 1, clippingLimit: 1, duplicates: 2, empty: 0, malformed: 0 });

    const byTitle = (t: string) => r.quotes.find((q) => q.title === t)!;
    expect(byTitle("The Underground Man's Spite").subjects).toEqual(['free-will', 'suffering']);
    expect(byTitle('Consciousness as Illness').subjects).toEqual(['consciousness', 'self-awareness']);
    expect(byTitle('Consciousness as Illness').text).toContain('\n\nFor man');
    expect(byTitle('Beauty Will Save the World').text).toContain('saved by beauty');
    expect(byTitle('Morning Preparation').page).toBe('33');
    expect(r.quotes.find((q) => q.text.startsWith('Very little'))!.title).toBeNull();
  });
});
