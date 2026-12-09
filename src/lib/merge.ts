import { reanchorMarks } from './marks';
import { dateValue, sameHighlight } from './similarity';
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

/** What should change on an existing quote, given a newly parsed version of it. */
function diff(q: Quote, p: ParsedQuote): Partial<Quote> {
  const changes: Partial<Quote> = {};

  // The Kindle text/location only replaces ours if the incoming highlight is newer.
  if (dateValue(p.highlightedAt) > dateValue(q.highlightedAt)) {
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
    changes.highlightedAt = p.highlightedAt;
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
  for (const pb of parsed.books) {
    if (bookIdByKey.has(pb.key)) continue;
    const b: Book = {
      id: newId(),
      title: pb.title,
      author: pb.author,
      createdAt: now,
      hidden: false,
      sourceKeys: [pb.key],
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

  return { newBooks, inserts, updates, unchanged };
}

/** `hideBookIds`: new books unticked in the import preview. */
export function applyMerge(lib: Library, m: MergeResult, hideBookIds: ReadonlySet<string> = new Set()): Library {
  const changesById = new Map(m.updates.map((u) => [u.id, u.changes]));
  return {
    books: [...lib.books, ...m.newBooks.map((b) => (hideBookIds.has(b.id) ? { ...b, hidden: true } : b))],
    quotes: [
      ...lib.quotes.map((q) => (changesById.has(q.id) ? { ...q, ...changesById.get(q.id) } : q)),
      ...m.inserts,
    ],
  };
}
