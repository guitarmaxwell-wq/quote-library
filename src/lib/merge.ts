import { splitAuthors } from './authors';
import { reanchorMarks } from './marks';
import { dateValue, normalizeText, sameHighlight } from './similarity';
import type { Book, Library, ParseResult, ParsedQuote, Quote } from './types';

export interface QuoteUpdate {
  id: string;
  changes: Partial<Quote>;
}

export interface MergeResult {
  newBooks: Book[];
  inserts: Quote[];
  updates: QuoteUpdate[];
  unchanged: number;
  /** Existing books that get a cover from this import (only present when there are any). */
  coverUpdates?: { id: string; coverUrl: string }[];
}

export interface MergeOptions {
  now?: string;
  newId?: () => string;
}

const sameArray = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

function pickBest(candidates: Quote[], p: ParsedQuote): Quote {
  const exact = candidates.find((q) => q.text === p.text);
  if (exact) return exact;
  if (p.locationEnd == null) return candidates[0];
  return [...candidates].sort(
    (a, b) => Math.abs((a.locationEnd ?? Infinity) - p.locationEnd!) - Math.abs((b.locationEnd ?? Infinity) - p.locationEnd!),
  )[0];
}

/**
 * Is `next` the same passage carried on further: all of `prev`'s words, and more?
 * (A highlight cut off at the end of a page, then dragged on to the next one.)
 */
export function extendsText(prev: string, next: string): boolean {
  const a = normalizeText(prev);
  const b = normalizeText(next);
  return !!a && b.length > a.length && b.includes(a);
}

/** What should change on an existing quote, given a newly parsed version of it. */
function diff(q: Quote, p: ParsedQuote): Partial<Quote> {
  const changes: Partial<Quote> = {};

  // The Kindle text/location replaces ours if the incoming highlight is newer, or if it is the
  // same passage made longer: the notebook page has no dates, so "newer" can't always be told.
  const newer = dateValue(p.highlightedAt) > dateValue(q.highlightedAt);
  if (newer || extendsText(q.text, p.text)) {
    if (p.text !== q.text) {
      changes.text = p.text;
      // Re-tag the longer/edited passage.
      changes.autoSubjects = null;
      changes.embedding = null;
      changes.tagVersion = null;
      // Keep my in-app highlights on the same words.
      if (q.marks.length) changes.marks = reanchorMarks(q.marks, p.text);
    }
    if (p.page !== q.page) changes.page = p.page;
    if (p.locationStart !== q.locationStart) changes.locationStart = p.locationStart;
    if (p.locationEnd !== q.locationEnd) changes.locationEnd = p.locationEnd;
    if (newer) changes.highlightedAt = p.highlightedAt;
  }

  // A new or edited Kindle note refreshes title/subjects, unless I edited them in the app.
  if (p.kindleNoteRaw != null && p.kindleNoteRaw !== q.kindleNoteRaw) {
    changes.kindleNoteRaw = p.kindleNoteRaw;
    if (!q.titleEdited && p.title !== q.title) changes.title = p.title;
    if (!q.subjectsEdited && !sameArray(p.subjects, q.subjects)) changes.subjects = p.subjects;
  }

  // highlightedAt alone (no real change) shouldn't count as an update.
  const keys = Object.keys(changes);
  if (keys.length === 1 && keys[0] === 'highlightedAt') return {};
  return changes;
}

export function mergeImport(existing: Library, parsed: ParseResult, opts: MergeOptions = {}): MergeResult {
  const now = opts.now ?? new Date().toISOString();
  const newId = opts.newId ?? (() => crypto.randomUUID());

  // A Kindle title line maps to whichever book it was combined into (or its own book).
  const bookIdByKey = new Map<string, string>();
  for (const b of existing.books) for (const k of b.sourceKeys) bookIdByKey.set(k, b.id);

  const newBooks: Book[] = [];
  const coverUpdates: { id: string; coverUrl: string }[] = [];
  for (const pb of parsed.books) {
    const existingId = bookIdByKey.get(pb.key);
    if (existingId) {
      // An edition's own cover (from an Amazon notebook page) beats a looked-up one.
      const book = existing.books.find((b) => b.id === existingId);
      if (pb.coverUrl && book && book.coverUrl !== pb.coverUrl && !book.coverUrl?.includes('media-amazon.com')) {
        coverUpdates.push({ id: existingId, coverUrl: pb.coverUrl });
      }
      continue;
    }
    const { author, translators } = splitAuthors(pb.author);
    const b: Book = {
      id: newId(),
      title: pb.title,
      author,
      translators,
      createdAt: now,
      hidden: false,
      sourceKeys: [pb.key],
      coverUrl: pb.coverUrl ?? null,
      coverColors: null,
      coverCheckedAt: null,
      notes: [],
      finishedOn: [],
      pageCount: null,
      pagesCheckedAt: null,
      shelfPosition: null,
    };
    newBooks.push(b);
    bookIdByKey.set(pb.key, b.id);
  }

  // Match within the same Kindle edition: locations differ between editions.
  const quotesBySource = new Map<string, Quote[]>();
  for (const q of existing.quotes) {
    const list = quotesBySource.get(q.sourceKey) ?? [];
    list.push(q);
    quotesBySource.set(q.sourceKey, list);
  }

  const used = new Set<string>();
  const inserts: Quote[] = [];
  const updates: QuoteUpdate[] = [];
  let unchanged = 0;

  for (const p of parsed.quotes) {
    const bookId = bookIdByKey.get(p.bookKey)!;
    const candidates = (quotesBySource.get(p.bookKey) ?? []).filter((q) => !used.has(q.id) && sameHighlight(q, p));

    if (!candidates.length) {
      inserts.push({
        id: newId(),
        bookId,
        sourceKey: p.bookKey,
        text: p.text,
        title: p.title,
        subjects: p.subjects,
        autoSubjects: null,
        embedding: null,
        tagVersion: null,
        page: p.page,
        locationStart: p.locationStart,
        locationEnd: p.locationEnd,
        highlightedAt: p.highlightedAt,
        kindleNoteRaw: p.kindleNoteRaw,
        titleEdited: false,
        subjectsEdited: false,
        favorite: false,
        personalNote: null,
        notes: [],
        folderIds: [],
        ideaIds: [],
        removed: false,
        marks: [],
        createdAt: now,
        updatedAt: now,
      });
      continue;
    }

    const match = pickBest(candidates, p);
    used.add(match.id);
    const changes = diff(match, p);
    if (Object.keys(changes).length) updates.push({ id: match.id, changes: { ...changes, updatedAt: now } });
    else unchanged++;
  }

  return coverUpdates.length ? { newBooks, inserts, updates, unchanged, coverUpdates } : { newBooks, inserts, updates, unchanged };
}

/** `hideBookIds`: new books unticked in the import preview. */
export function applyMerge(lib: Library, m: MergeResult, hideBookIds: ReadonlySet<string> = new Set()): Library {
  const changesById = new Map(m.updates.map((u) => [u.id, u.changes]));
  const covers = new Map((m.coverUpdates ?? []).map((c) => [c.id, c.coverUrl]));
  const books = covers.size
    ? lib.books.map((b) => (covers.has(b.id) ? { ...b, coverUrl: covers.get(b.id)!, coverColors: null, coverCheckedAt: null } : b))
    : lib.books;
  return {
    ...lib,
    books: [...books, ...m.newBooks.map((b) => (hideBookIds.has(b.id) ? { ...b, hidden: true } : b))],
    quotes: [
      ...lib.quotes.map((q) => (changesById.has(q.id) ? { ...q, ...changesById.get(q.id) } : q)),
      ...m.inserts,
    ],
  };
}
