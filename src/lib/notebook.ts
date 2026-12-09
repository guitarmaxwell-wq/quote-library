// Parses a saved Amazon Kindle notebook page (read.amazon.com/notebook, "Webpage, HTML only")
// into the same shape as parseClippings, so merging, dedupe and tagging work unchanged.
// The page shows one book at a time: the one selected on the left when it was saved.
import { amazonCoverFromSrc } from './covers';
import { bookKey, normalizeAuthor, parseNote, parseTitleLine } from './parser';
import { sameHighlight } from './similarity';
import type { ParseResult, ParsedBook, ParsedQuote, SkippedCounts } from './types';

export function isNotebookHtml(text: string): boolean {
  return /kp-notebook|kp-annotation/.test(text);
}

const clean = (s: string | null | undefined) =>
  (s ?? '')
    .replace(/ /g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

const emptySkipped = (): SkippedCounts => ({ bookmarks: 0, clippingLimit: 0, duplicates: 0, empty: 0, malformed: 0 });

/** "Location: 1,234" → 1234; "Page: xxvi" → "xxvi". */
function readPosition(row: Element): { location: number | null; page: string | null } {
  const input = row.querySelector<HTMLInputElement>('input#kp-annotation-location');
  const header = clean(row.querySelector('#annotationHighlightHeader, #annotationNoteHeader')?.textContent);
  let location: number | null = null;
  const fromInput = input?.value ? Number(input.value.replace(/,/g, '')) : NaN;
  if (Number.isFinite(fromInput) && fromInput > 0) location = fromInput;
  else {
    const m = header.match(/Location:?\s*([\d,]+)/i);
    if (m) location = Number(m[1].replace(/,/g, ''));
  }
  const p = header.match(/Page:?\s*([0-9]+|[ivxlcdm]+)\b/i);
  return { location, page: p ? p[1].toLowerCase() : null };
}

/**
 * The notebook lists authors as "Leo Tolstoy, Richard Pevear, and Larissa Volokhonsky".
 * Joined the same way the clippings parser joins them, so the same book gets the same key.
 */
export function notebookAuthors(raw: string): string | null {
  const names = raw
    .replace(/^by:?\s*/i, '')
    .split(/\s*,\s*(?:and\s+)?|\s+and\s+|\s*;\s*/i)
    .map((n) => n.trim())
    .filter(Boolean);
  return names.length ? normalizeAuthor(names.join('; ')) : null;
}

function readBook(doc: Document): ParsedBook | null {
  // "Anna Karenina (Oprah's Book Club): (Penguin Classics Deluxe Edition)" — the Kindle itself
  // writes these without the colon, so drop it to match books from My Clippings.txt.
  const titleText = clean(doc.querySelector('h3.kp-notebook-metadata')?.textContent).replace(/\)\s*:\s*\(/g, ') (');
  if (!titleText) return null;
  // The author line is the secondary-coloured metadata paragraph, not the "Your Kindle Notes For:" label.
  const authorEl = [...doc.querySelectorAll('p.kp-notebook-metadata')].find(
    (p) => p.classList.contains('a-color-secondary') && !/notes for/i.test(p.textContent ?? ''),
  );
  const author = notebookAuthors(clean(authorEl?.textContent));
  // The selected book's cover sits next to its title ("./notebook_files/91ZxYdPZa+L._SY160.jpg").
  const coverImg =
    doc.querySelector<HTMLImageElement>('.kp-notebook-bookcover-container img') ??
    doc.querySelector<HTMLImageElement>('img.kp-notebook-cover-image-border');
  const coverUrl = amazonCoverFromSrc(coverImg?.getAttribute('src'));
  if (author) return { key: bookKey(titleText, author), title: titleText, author, coverUrl };
  const parsed = parseTitleLine(titleText);
  return { key: bookKey(parsed.title, parsed.author), title: parsed.title, author: parsed.author, coverUrl };
}

/** "64 Highlights | 0 Notes" from the page header, when present. */
function expectedCount(doc: Document): number | null {
  const m = clean(doc.querySelector('#kp-notebook-annotation-count')?.textContent).match(/(\d+)\s*Highlights?\s*\|\s*(\d+)\s*Notes?/i);
  return m ? Number(m[1]) : null;
}

export function parseNotebookHtml(
  html: string,
  parse: (html: string) => Document = (h) => new DOMParser().parseFromString(h, 'text/html'),
): ParseResult {
  const doc = parse(html);
  const skipped = emptySkipped();
  const book = readBook(doc);
  if (!book) return { books: [], quotes: [], skipped: { ...skipped, malformed: 1 }, orphanNotes: [] };

  // Each annotation row holds a highlight and/or a note. Find rows via the highlight/note spans,
  // since Amazon reuses the same ids on every row.
  const rows = new Set<Element>();
  for (const el of doc.querySelectorAll('#highlight, #note')) {
    rows.add(el.closest('.a-spacing-base') ?? el.closest('.a-row') ?? el.parentElement ?? el);
  }

  const quotes: ParsedQuote[] = [];
  const orphanNotes: ParsedQuote[] = [];
  for (const row of rows) {
    const text = clean(row.querySelector('#highlight')?.textContent);
    const note = clean(row.querySelector('#note')?.textContent) || null;
    const { location, page } = readPosition(row);
    if (!text && !note) {
      skipped.empty++;
      continue;
    }
    const base = {
      bookKey: book.key,
      page,
      locationStart: location,
      locationEnd: location,
      highlightedAt: null, // the notebook page doesn't show dates
      kindleNoteRaw: note,
    };
    if (text) {
      const { title, subjects } = note ? parseNote(note) : { title: null, subjects: [] };
      quotes.push({ ...base, text, title, subjects, orphan: false });
    } else {
      const q: ParsedQuote = { ...base, text: note!, title: null, subjects: parseNote(note!).subjects, orphan: true };
      quotes.push(q);
      orphanNotes.push(q);
    }
  }

  const expected = expectedCount(doc);
  const found = quotes.filter((q) => !q.orphan).length;
  const hiddenByAmazon = !!doc.querySelector('#kp-notebook-hidden-annotations-summary:not(.aok-hidden)');
  return {
    books: quotes.length ? [book] : [],
    quotes,
    skipped,
    orphanNotes,
    warnings: [
      ...(expected !== null && found < expected
        ? [`${book.title}: the page lists ${expected} highlights but only ${found} were saved. Scroll to the end of the book's highlights before saving the page.`]
        : []),
      ...(hiddenByAmazon ? [`${book.title}: Amazon hid or shortened some highlights because of the publisher's export limit.`] : []),
    ],
  };
}

/**
 * Combines results from several files picked at once (e.g. My Clippings.txt plus notebook pages).
 * The same highlight found in two files is kept once: the first file's version wins, and a note
 * from the other version fills in a missing one.
 */
export function combineResults(results: ParseResult[]): ParseResult {
  const books = new Map<string, ParsedBook>();
  const quotes: ParsedQuote[] = [];
  const skipped = emptySkipped();
  for (const r of results) {
    for (const b of r.books) if (!books.has(b.key)) books.set(b.key, b);
    for (const k of Object.keys(skipped) as (keyof SkippedCounts)[]) skipped[k] += r.skipped[k];
    for (const q of r.quotes) {
      const dup = quotes.find((x) => x.bookKey === q.bookKey && x.orphan === q.orphan && sameHighlight(x, q));
      if (!dup) {
        quotes.push(q);
        continue;
      }
      skipped.duplicates++;
      if (!dup.kindleNoteRaw && q.kindleNoteRaw) {
        dup.kindleNoteRaw = q.kindleNoteRaw;
        if (!dup.orphan) Object.assign(dup, parseNote(q.kindleNoteRaw));
      }
      dup.highlightedAt ??= q.highlightedAt;
    }
  }
  return {
    books: [...books.values()],
    quotes,
    skipped,
    orphanNotes: quotes.filter((q) => q.orphan),
    warnings: results.flatMap((r) => r.warnings ?? []),
  };
}

/** Parses one picked file by its type: a notebook page (.html) or My Clippings.txt. */
export function parseImportFile(text: string, parseClippings: (t: string) => ParseResult): ParseResult {
  return isNotebookHtml(text) ? parseNotebookHtml(text) : parseClippings(text);
}
