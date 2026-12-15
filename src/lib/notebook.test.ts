// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyMerge, mergeImport } from './merge';
import { combineResults, isNotebookHtml, notebookAuthors, parseImportFile, parseNotebookHtml } from './notebook';
import { bookKey, parseClippings } from './parser';
import type { Library } from './types';

const html = readFileSync('fixtures/sample-notebook.html', 'utf8');
const AK = bookKey("Anna Karenina (Oprah's Book Club)", 'Leo Tolstoy');

describe('parseNotebookHtml', () => {
  const r = parseNotebookHtml(html);

  it('reads the selected book', () => {
    expect(r.books).toEqual([{ key: AK, title: "Anna Karenina (Oprah's Book Club)", author: 'Leo Tolstoy', coverUrl: null }]);
  });

  it('reads highlights, notes, locations and pages', () => {
    const [first, second] = r.quotes.filter((q) => !q.orphan);
    expect(first).toMatchObject({
      text: 'Happy families are all alike; every unhappy family is unhappy in its own way.',
      title: 'Unhappy Families',
      subjects: ['family', 'happiness'],
      locationStart: 98,
      locationEnd: 98,
      highlightedAt: null,
    });
    expect(second).toMatchObject({ locationStart: 1204, page: '12', title: null, kindleNoteRaw: null });
  });

  it('keeps a note without a highlight as a flagged orphan', () => {
    expect(r.orphanNotes).toHaveLength(1);
    expect(r.orphanNotes[0]).toMatchObject({ text: 'Come back to the mowing chapter #reread', subjects: ['reread'], locationStart: 2500 });
  });

  it('reads the real page layout: label line, colon in the title, translators', () => {
    const real = parseNotebookHtml(`
      <div class="a-row a-spacing-base"><div class="a-column a-span5">
        <p class="a-spacing-small a-size-mini a-color-base kp-notebook-selectable kp-notebook-metadata a-text-bold a-text-caps">Your Kindle Notes For:</p>
        <h3 class="a-spacing-top-small a-color-base kp-notebook-selectable kp-notebook-metadata">Anna Karenina (Oprah's Book Club): (Penguin Classics Deluxe Edition)</h3>
        <p class="a-spacing-none a-spacing-top-micro a-size-base a-color-secondary kp-notebook-selectable kp-notebook-metadata">Leo Tolstoy, Richard Pevear, and Larissa Volokhonsky</p>
      </div></div>
      <span id="kp-notebook-annotation-count">2&nbsp;Highlights | 0&nbsp;Notes</span>
      <div id="kp-notebook-annotations">
        <div class="a-row a-spacing-base"><div class="a-row"><input type="hidden" value="4957" id="kp-annotation-location">
          <span id="annotationHighlightHeader">Yellow highlight | Page:&nbsp;224</span></div>
          <div class="a-row a-spacing-top-medium"><div class="a-column a-span10 a-spacing-small">
            <div class="a-row kp-notebook-highlight"><span id="highlight">From Varenka she understood…</span></div>
            <div class="a-row a-spacing-top-base kp-notebook-note aok-hidden"><span id="note"></span></div>
          </div></div>
        </div>
      </div>`);
    expect(real.books[0]).toMatchObject({
      title: "Anna Karenina (Oprah's Book Club) (Penguin Classics Deluxe Edition)",
      author: 'Leo Tolstoy, Richard Pevear, Larissa Volokhonsky',
    });
    expect(real.quotes[0]).toMatchObject({ locationStart: 4957, page: '224', title: null });
    // The header says 2 highlights but only 1 was on the saved page.
    expect(real.warnings?.[0]).toMatch(/lists 2 highlights but only 1/);
  });

  it("takes the edition's cover from the saved page", () => {
    const withCover = parseNotebookHtml(
      `<div class="kp-notebook-bookcover-container"><img src="./notebook_files/91ZxYdPZa+L._SY160.jpg"></div>
       <h3 class="kp-notebook-metadata">Some Book</h3>
       <p class="a-color-secondary kp-notebook-metadata">Ann Author</p>
       <div class="a-row a-spacing-base"><input type="hidden" value="10" id="kp-annotation-location"><span id="highlight">Words.</span></div>`,
    );
    expect(withCover.books[0].coverUrl).toBe('https://m.media-amazon.com/images/I/91ZxYdPZa+L._SY400_.jpg');
  });

  it('reports an unrecognized page as malformed', () => {
    const bad = parseNotebookHtml('<html><body><p>Sign in</p></body></html>');
    expect(bad.quotes).toHaveLength(0);
    expect(bad.skipped.malformed).toBe(1);
  });
});

describe('picking files', () => {
  it('gives the same book key as My Clippings.txt for the same edition', () => {
    const clip = parseClippings(
      "Anna Karenina (Oprah's Book Club) (Penguin Classics Deluxe Edition) (Tolstoy, Leo; Pevear, Richard; Volokhonsky, Larissa)\n- Your Highlight on page 224 | Location 4957-4958 | Added on Monday, January 5, 2026 9:00:00 AM\n\nFrom Varenka she understood…\n==========\n",
    );
    expect(notebookAuthors('Leo Tolstoy, Richard Pevear, and Larissa Volokhonsky')).toBe(clip.books[0].author);
  });

  it('detects notebook pages vs clippings', () => {
    expect(isNotebookHtml(html)).toBe(true);
    expect(isNotebookHtml('Book (A)\n- Your Highlight')).toBe(false);
    expect(parseImportFile(html, parseClippings).books[0].key).toBe(AK);
  });

  it('a highlight in both My Clippings.txt and the notebook is kept once, with the dated version', () => {
    const clip = parseClippings(
      "Anna Karenina (Oprah's Book Club) (Tolstoy, Leo)\n- Your Highlight on page 1 | Location 98-99 | Added on Monday, January 5, 2026 9:00:00 AM\n\nHappy families are all alike; every unhappy family is unhappy in its own way.\n==========\n",
    );
    const both = combineResults([clip, parseNotebookHtml(html)]);
    const happy = both.quotes.filter((q) => q.text.startsWith('Happy families'));
    expect(happy).toHaveLength(1);
    expect(happy[0].highlightedAt).not.toBeNull(); // from the clippings file
    expect(happy[0].title).toBe('Unhappy Families'); // note filled in from the notebook
    expect(both.skipped.duplicates).toBe(1);
  });

  it('importing the same notebook page twice changes nothing', () => {
    const empty: Library = { books: [], quotes: [] };
    const first = mergeImport(empty, parseNotebookHtml(html));
    const lib = applyMerge(empty, first);
    const second = mergeImport(lib, parseNotebookHtml(html));
    expect(second.inserts).toHaveLength(0);
    expect(second.updates).toHaveLength(0);
    expect(second.unchanged).toBe(3);
  });
});

describe('re-importing a notebook page after fixing cut-off highlights', () => {
  const page = (rows: [number, string][]) =>
    `<h3 class="kp-notebook-metadata">Notes from Underground</h3><p class="a-color-secondary kp-notebook-metadata">Fyodor Dostoevsky</p>
     <div id="kp-notebook-annotations">` +
    rows
      .map(
        ([loc, t]) =>
          `<div class="a-row a-spacing-base"><input type="hidden" id="kp-annotation-location" value="${loc}"><span id="annotationHighlightHeader">Yellow highlight | Location: ${loc}</span><div class="a-row kp-notebook-highlight"><span id="highlight">${t}</span></div></div>`,
      )
      .join('') +
    `</div>`;
  const cut = 'I am a sick man. I am a spiteful man. I am an unattractive man. I believe my liver is';
  const full = cut + ' diseased. However, I know nothing at all about my disease.';
  const cut2 = 'Man only likes to count his troubles; he does not';
  const full2 = 'And why? Because ' + cut2 + ' calculate his happiness.';
  const other = 'Suffering is the sole origin of consciousness.';
  const opts = { now: '2026-12-15T00:00:00.000Z', newId: (() => { let i = 0; return () => `q${++i}`; })() };
  const empty: Library = { books: [], quotes: [] };
  const a = applyMerge(empty, mergeImport(empty, parseNotebookHtml(page([[40, cut], [300, cut2], [500, other]])), opts));
  const fav: Library = { ...a, quotes: a.quotes.map((q) => (q.text === cut ? { ...q, favorite: true } : q)) };
  // The second one was redone starting a little earlier, so its location moved back.
  const m = mergeImport(fav, parseNotebookHtml(page([[40, full], [297, full2], [500, other]])), opts);
  const b = applyMerge(fav, m);

  it('fills in the missing endings instead of adding new quotes', () => {
    expect(m.inserts).toHaveLength(0);
    expect(m.updates).toHaveLength(2);
    expect(m.unchanged).toBe(1);
    expect(b.quotes.map((q) => q.text)).toEqual([full, full2, other]);
  });

  it('keeps the same quotes, with my favourites, and re-tags the longer text', () => {
    expect(b.quotes.map((q) => q.id)).toEqual(a.quotes.map((q) => q.id));
    expect(b.quotes[0]).toMatchObject({ favorite: true, autoSubjects: null });
    expect(b.quotes[1].locationStart).toBe(297);
  });

  it('importing the old cut-off page again does not shorten them back', () => {
    const again = mergeImport(b, parseNotebookHtml(page([[40, cut], [300, cut2], [500, other]])), opts);
    expect(again.updates).toHaveLength(0);
    expect(again.inserts).toHaveLength(0);
  });
});

describe('two cut-off highlights redone as one', () => {
  const page = (rows: [number, string][]) =>
    `<h3 class="kp-notebook-metadata">Notes from Underground</h3><p class="a-color-secondary kp-notebook-metadata">Fyodor Dostoevsky</p>
     <div id="kp-notebook-annotations">` +
    rows
      .map(
        ([loc, t]) =>
          `<div class="a-row a-spacing-base"><input type="hidden" id="kp-annotation-location" value="${loc}"><span id="annotationHighlightHeader">Yellow highlight | Location: ${loc}</span><div class="a-row kp-notebook-highlight"><span id="highlight">${t}</span></div></div>`,
      )
      .join('') +
    `</div>`;
  const first = 'science itself will teach man that in fact he has neither will nor caprice, and that he himself is';
  const second = 'Consequently, these laws of nature need only be discovered, and then man will no longer be answerable for his actions. Needless to say, all human actions will then be calculated according to these';
  const whole =
    'science itself will teach man that in fact he has neither will nor caprice, and that he himself is nothing but a sort of piano key. ' +
    'Consequently, these laws of nature need only be discovered, and then man will no longer be answerable for his actions. Needless to say, all human actions will then be calculated according to these laws, mathematically.';
  const opts = { now: '2026-12-15T00:00:00.000Z', newId: (() => { let i = 0; return () => `c${++i}`; })() };
  const empty: Library = { books: [], quotes: [] };
  const a = applyMerge(empty, mergeImport(empty, parseNotebookHtml(page([[610, first], [616, second]])), opts));
  const [one, two] = a.quotes;
  const note = { id: 'n1', text: 'the piano key', createdAt: '2026-12-01T00:00:00.000Z', struck: false };
  const mine: Library = { ...a, quotes: a.quotes.map((q) => (q.id === two.id ? { ...q, favorite: true, notes: [note], folderIds: ['f1'] } : q)) };
  const m = mergeImport(mine, parseNotebookHtml(page([[610, whole]])), opts);
  const b = applyMerge(mine, m);

  it('fills in one and folds the other into it', () => {
    expect(m.inserts).toHaveLength(0);
    expect(m.combined).toBe(1);
    const shown = b.quotes.filter((q) => !q.removed);
    expect(shown).toHaveLength(1);
    expect(shown[0]).toMatchObject({ id: one.id, text: whole });
    expect(b.quotes.find((q) => q.id === two.id)?.removed).toBe(true);
  });

  it('moves the favourite, notes and folders of the folded quote onto the whole one', () => {
    expect(b.quotes.find((q) => q.id === one.id)).toMatchObject({ favorite: true, notes: [note], folderIds: ['f1'] });
  });

  it('a second import of the same page changes nothing', () => {
    const again = mergeImport(b, parseNotebookHtml(page([[610, whole]])), opts);
    expect(again.updates).toHaveLength(0);
    expect(again.inserts).toHaveLength(0);
    expect(again.combined).toBeUndefined();
  });
});
