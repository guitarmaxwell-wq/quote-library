import type { ParseResult, ParsedBook, ParsedQuote, SkippedCounts } from './types';
import { dateValue, sameHighlight } from './similarity';

export type EntryKind = 'highlight' | 'note' | 'bookmark';

export interface EntryMeta {
  kind: EntryKind | null;
  /** As printed: "14", or "xxvi" for front matter. */
  page: string | null;
  locationStart: number | null;
  locationEnd: number | null;
  addedAt: string | null;
}

interface RawEntry extends EntryMeta {
  bookKey: string;
  text: string;
  /** Position in the file; later entries win ties. */
  order: number;
}

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

const CLIPPING_LIMIT = /^<?\s*you have reached the clipping limit/i;

export function bookKey(title: string, author: string | null): string {
  return `${title}\n${author ?? ''}`;
}

/** "Dostoevsky, Fyodor" → "Fyodor Dostoevsky"; "A, B; C, D" → "B A, D C". */
export function normalizeAuthor(raw: string): string | null {
  const names = raw
    .split(';')
    .map((n) => n.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .map((n) => {
      const parts = n.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length === 2 && !/^(jr|sr|ii|iii|iv)\.?$/i.test(parts[1])) {
        return `${parts[1]} ${parts[0]}`;
      }
      return n;
    });
  return names.length ? names.join(', ') : null;
}

/**
 * Publisher series / edition labels that Kindle sometimes leaves in the last parentheses
 * when a book has no author, e.g. "The Idiot (Vintage Classics)".
 */
const NOT_AN_AUTHOR =
  /\b(classics?|editions?|library|press|publishing|publishers|books|penguin|vintage|oxford|bantam|signet|everyman|annotated|unabridged|abridged|illustrated|revised|updated|expanded|translated|translation|series|collection|volume|vol\.?|book \d+)\b/i;

/** Line 1: "Book Title (Author)". The author is in the LAST set of parentheses. */
export function parseTitleLine(line: string): { title: string; author: string | null } {
  const s = line.replace(/﻿/g, '').trim();
  const m = s.match(/^(.*)\(([^()]*)\)\s*$/);
  if (!m || !m[1].trim() || NOT_AN_AUTHOR.test(m[2])) return { title: s, author: null };
  return { title: m[1].trim(), author: normalizeAuthor(m[2]) };
}

const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };

export function romanToInt(s: string): number | null {
  const r = s.toLowerCase();
  if (!/^[ivxlcdm]+$/.test(r)) return null;
  let total = 0;
  for (let i = 0; i < r.length; i++) {
    const v = ROMAN[r[i]];
    const next = ROMAN[r[i + 1]] ?? 0;
    total += v < next ? -v : v;
  }
  return total;
}

/** Sort key for a page label: front matter (roman numerals) sorts before page 1. */
export function pageSortValue(page: string | null): number {
  if (page == null) return 0;
  if (/^\d+$/.test(page)) return Number(page);
  const r = romanToInt(page);
  return r == null ? 0 : r - 100000;
}

function monthIndex(name: string): number {
  const n = name.toLowerCase();
  if (n.length < 3) return -1;
  return MONTHS.findIndex((m) => m.startsWith(n.slice(0, 3)));
}

function buildDate(
  y: string, mo: number, d: string, h: string, mi: string, s: string | undefined, ampm: string | undefined,
): string | null {
  if (mo < 0) return null;
  let hour = Number(h);
  if (ampm) {
    const pm = ampm.toUpperCase() === 'PM';
    if (pm && hour < 12) hour += 12;
    if (!pm && hour === 12) hour = 0;
  }
  const date = new Date(Number(y), mo, Number(d), hour, Number(mi), Number(s ?? 0));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Parses "Saturday, November 22, 2026 10:41:07 PM" (and a few variants). Never throws. */
export function parseKindleDate(raw: string): string | null {
  const s = raw.trim();
  // US: "November 22, 2026 10:41:07 PM"
  let m = s.match(/([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?/i);
  if (m) {
    const r = buildDate(m[3], monthIndex(m[1]), m[2], m[4], m[5], m[6], m[7]);
    if (r) return r;
  }
  // UK: "22 November 2026 22:41:07"
  m = s.match(/(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?/i);
  if (m) {
    const r = buildDate(m[3], monthIndex(m[2]), m[1], m[4], m[5], m[6], m[7]);
    if (r) return r;
  }
  const t = Date.parse(s.replace(/^[A-Za-z]+,\s*/, ''));
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** Expands abbreviated ranges like "1234-56" → 1256. */
function expandRangeEnd(start: number, endStr: string): number {
  let end = Number(endStr);
  const startStr = String(start);
  if (end < start && endStr.length < startStr.length) {
    end = Number(startStr.slice(0, startStr.length - endStr.length) + endStr);
  }
  return end < start ? start : end;
}

/** Line 2: "- Your Highlight on page 14 | Location 201-204 | Added on ..." */
export function parseMetaLine(line: string): EntryMeta {
  const kindM = line.match(/Your\s+(Highlight|Note|Bookmark)/i);
  const pageM = line.match(/\bpage\s+(\d+|[ivxlcdm]+)\b/i);
  const locM = line.match(/\b(?:location|loc\.?)\s+(\d+)(?:\s*-\s*(\d+))?/i);
  const dateM = line.match(/Added on\s+(.+?)\s*$/i);

  let locationStart: number | null = null;
  let locationEnd: number | null = null;
  if (locM) {
    locationStart = Number(locM[1]);
    locationEnd = locM[2] ? expandRangeEnd(locationStart, locM[2]) : locationStart;
  }
  return {
    kind: kindM ? (kindM[1].toLowerCase() as EntryKind) : null,
    page: pageM ? pageM[1].toLowerCase() : null,
    locationStart,
    locationEnd,
    addedAt: dateM ? parseKindleDate(dateM[1]) : null,
  };
}

/** "The Underground Man's Spite #free-will #suffering" → title + lowercase subjects. */
export function parseNote(note: string): { title: string | null; subjects: string[] } {
  const subjects: string[] = [];
  const stripped = note.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_all, pre: string, tag: string) => {
    const t = tag.toLowerCase().replace(/^[-_]+|[-_]+$/g, '');
    if (t && !subjects.includes(t)) subjects.push(t);
    return pre;
  });
  const title = stripped.replace(/\s+/g, ' ').trim();
  return { title: title || null, subjects };
}

/** Newer first; ties → longer text; ties → later in file. */
function compareRecencyDesc(a: RawEntry, b: RawEntry): number {
  return (
    dateValue(b.addedAt) - dateValue(a.addedAt) ||
    b.text.length - a.text.length ||
    b.order - a.order
  );
}

function noteMatches(h: RawEntry, n: RawEntry): boolean {
  if (h.bookKey !== n.bookKey) return false;
  if (n.locationStart != null) {
    if (h.locationStart == null) return false;
    const end = h.locationEnd ?? h.locationStart;
    return h.locationStart <= n.locationStart && n.locationStart <= end;
  }
  // Page-only note: match a highlight on the same page.
  return n.page != null && h.page === n.page;
}

export function parseClippings(input: string): ParseResult {
  const text = input.replace(/﻿/g, '').replace(/\r\n?/g, '\n');
  const chunks = text.split(/^==========[ \t]*$/m);
  const skipped: SkippedCounts = { bookmarks: 0, clippingLimit: 0, duplicates: 0, empty: 0, malformed: 0 };
  const books = new Map<string, ParsedBook>();
  const highlights: RawEntry[] = [];
  const notes: RawEntry[] = [];

  chunks.forEach((chunk, order) => {
    const lines = chunk.split('\n');
    while (lines.length && !lines[0].trim()) lines.shift();
    if (!lines.length) return; // trailing chunk after the last separator
    if (lines.length < 2) {
      skipped.malformed++;
      return;
    }
    const meta = parseMetaLine(lines[1]);
    if (!meta.kind) {
      skipped.malformed++;
      return;
    }
    if (meta.kind === 'bookmark') {
      skipped.bookmarks++;
      return;
    }
    const body = lines
      .slice(2)
      .map((l) => l.replace(/\s+$/, ''))
      .join('\n')
      .trim();
    if (CLIPPING_LIMIT.test(body)) {
      skipped.clippingLimit++;
      return;
    }
    if (!body) {
      skipped.empty++;
      return;
    }
    const { title, author } = parseTitleLine(lines[0]);
    const key = bookKey(title, author);
    if (!books.has(key)) books.set(key, { key, title, author });
    const entry: RawEntry = { ...meta, bookKey: key, text: body, order };
    (meta.kind === 'highlight' ? highlights : notes).push(entry);
  });

  // 1. Collapse edited/extended highlights: keep the newest version of overlapping ones.
  const kept: RawEntry[] = [];
  for (const h of [...highlights].sort(compareRecencyDesc)) {
    if (kept.some((k) => k.bookKey === h.bookKey && sameHighlight(k, h))) skipped.duplicates++;
    else kept.push(h);
  }

  // 2. Link notes to highlights, newest note first so edited notes win.
  const noteFor = new Map<RawEntry, RawEntry>();
  const orphans: RawEntry[] = [];
  for (const n of [...notes].sort(compareRecencyDesc)) {
    const loc = n.locationStart;
    const candidates = kept.filter((h) => noteMatches(h, n));
    if (!candidates.length) {
      const dupOrphan = orphans.some(
        (o) => o.bookKey === n.bookKey && o.locationStart === loc && o.page === n.page,
      );
      if (dupOrphan) skipped.duplicates++;
      else orphans.push(n);
      continue;
    }
    candidates.sort((a, b) => {
      if (loc != null) {
        const da = Math.abs((a.locationEnd ?? a.locationStart!) - loc);
        const db = Math.abs((b.locationEnd ?? b.locationStart!) - loc);
        if (da !== db) return da - db;
      }
      return compareRecencyDesc(a, b);
    });
    const target = candidates[0];
    if (noteFor.has(target)) skipped.duplicates++; // an older version of this note
    else noteFor.set(target, n);
  }

  const quotes: ParsedQuote[] = kept.map((h) => {
    const note = noteFor.get(h);
    const { title, subjects } = note ? parseNote(note.text) : { title: null, subjects: [] };
    return {
      bookKey: h.bookKey,
      text: h.text,
      title,
      subjects,
      page: h.page,
      locationStart: h.locationStart,
      locationEnd: h.locationEnd,
      highlightedAt: h.addedAt,
      kindleNoteRaw: note ? note.text : null,
      orphan: false,
    };
  });

  const orphanNotes: ParsedQuote[] = orphans.map((n) => ({
    bookKey: n.bookKey,
    text: n.text,
    title: null,
    subjects: parseNote(n.text).subjects,
    page: n.page,
    locationStart: n.locationStart,
    locationEnd: n.locationEnd,
    highlightedAt: n.addedAt,
    kindleNoteRaw: n.text,
    orphan: true,
  }));

  const all = [...quotes, ...orphanNotes].sort(
    (a, b) =>
      a.bookKey.localeCompare(b.bookKey) ||
      (a.locationStart ?? pageSortValue(a.page)) - (b.locationStart ?? pageSortValue(b.page)),
  );
  const usedBooks = new Set(all.map((q) => q.bookKey));

  return {
    books: [...books.values()].filter((b) => usedBooks.has(b.key)),
    quotes: all,
    skipped,
    orphanNotes,
  };
}
