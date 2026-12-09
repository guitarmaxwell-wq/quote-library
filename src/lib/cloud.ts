// Saving the library to Supabase. The app keeps the whole library in memory (it's small); after
// each change, the difference from the last saved state is pushed: changed or new rows are
// upserted, removed rows are deleted. A failed push simply leaves the difference in place, so the
// next push (or Retry) sends it again.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Mark } from './marks';
import type { Book, Library, Quote } from './types';

// ---- Row mapping (database snake_case <-> app camelCase). user_id is never sent: the database
// fills it from the signed-in user on insert, and row-level security checks it. ----

export interface BookRow {
  id: string;
  title: string;
  author: string | null;
  hidden: boolean;
  source_keys: string[];
  created_at: string;
}

export interface QuoteRow {
  id: string;
  book_id: string;
  source_key: string;
  text: string;
  title: string | null;
  subjects: string[];
  auto_subjects: string[] | null;
  embedding: string | null;
  tag_version: string | null;
  page: string | null;
  location_start: number | null;
  location_end: number | null;
  highlighted_at: string | null;
  kindle_note_raw: string | null;
  title_edited: boolean;
  subjects_edited: boolean;
  favorite: boolean;
  personal_note: string | null;
  marks: Mark[];
  created_at: string;
  updated_at: string;
}

export const BOOK_COLUMNS = 'id,title,author,hidden,source_keys,created_at';
export const QUOTE_COLUMNS =
  'id,book_id,source_key,text,title,subjects,auto_subjects,embedding,tag_version,page,location_start,location_end,highlighted_at,kindle_note_raw,title_edited,subjects_edited,favorite,personal_note,marks,created_at,updated_at';

export const toBookRow = (b: Book): BookRow => ({
  id: b.id,
  title: b.title,
  author: b.author,
  hidden: b.hidden,
  source_keys: b.sourceKeys,
  created_at: b.createdAt,
});

export const fromBookRow = (r: BookRow): Book => ({
  id: r.id,
  title: r.title,
  author: r.author,
  hidden: r.hidden,
  sourceKeys: r.source_keys ?? [],
  createdAt: r.created_at,
});

export const toQuoteRow = (q: Quote): QuoteRow => ({
  id: q.id,
  book_id: q.bookId,
  source_key: q.sourceKey,
  text: q.text,
  title: q.title,
  subjects: q.subjects,
  auto_subjects: q.autoSubjects,
  embedding: q.embedding,
  tag_version: q.tagVersion,
  page: q.page,
  location_start: q.locationStart,
  location_end: q.locationEnd,
  highlighted_at: q.highlightedAt,
  kindle_note_raw: q.kindleNoteRaw,
  title_edited: q.titleEdited,
  subjects_edited: q.subjectsEdited,
  favorite: q.favorite,
  personal_note: q.personalNote,
  marks: q.marks,
  created_at: q.createdAt,
  updated_at: q.updatedAt,
});

export const fromQuoteRow = (r: QuoteRow): Quote => ({
  id: r.id,
  bookId: r.book_id,
  sourceKey: r.source_key,
  text: r.text,
  title: r.title,
  subjects: r.subjects ?? [],
  autoSubjects: r.auto_subjects,
  embedding: r.embedding,
  tagVersion: r.tag_version,
  page: r.page,
  locationStart: r.location_start,
  locationEnd: r.location_end,
  highlightedAt: r.highlighted_at,
  kindleNoteRaw: r.kindle_note_raw,
  titleEdited: r.title_edited,
  subjectsEdited: r.subjects_edited,
  favorite: r.favorite,
  personalNote: r.personal_note,
  marks: Array.isArray(r.marks) ? r.marks : [],
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

// ---- Differences between two library states ----

export interface LibraryDiff {
  upsertBooks: Book[];
  upsertQuotes: Quote[];
  deleteBookIds: string[];
  deleteQuoteIds: string[];
}

/**
 * What changed from `saved` to `current`. The app updates rows immutably, so a changed row is a
 * different object; unchanged rows are the same object and are skipped.
 */
export function diffLibraries(saved: Library, current: Library): LibraryDiff {
  const savedBooks = new Map(saved.books.map((b) => [b.id, b]));
  const savedQuotes = new Map(saved.quotes.map((q) => [q.id, q]));
  const currentBookIds = new Set(current.books.map((b) => b.id));
  const currentQuoteIds = new Set(current.quotes.map((q) => q.id));
  return {
    upsertBooks: current.books.filter((b) => savedBooks.get(b.id) !== b),
    upsertQuotes: current.quotes.filter((q) => savedQuotes.get(q.id) !== q),
    deleteBookIds: saved.books.filter((b) => !currentBookIds.has(b.id)).map((b) => b.id),
    deleteQuoteIds: saved.quotes.filter((q) => !currentQuoteIds.has(q.id)).map((q) => q.id),
  };
}

export const isEmptyDiff = (d: LibraryDiff) =>
  !d.upsertBooks.length && !d.upsertQuotes.length && !d.deleteBookIds.length && !d.deleteQuoteIds.length;

const CHUNK = 500;
const chunks = <T,>(items: T[]) => Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) => items.slice(i * CHUNK, (i + 1) * CHUNK));

/** Sends a difference to Supabase. Order matters: books exist before their quotes are written. */
export async function pushDiff(db: SupabaseClient, d: LibraryDiff): Promise<void> {
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
  };
  for (const c of chunks(d.upsertBooks)) check(await db.from('books').upsert(c.map(toBookRow)));
  for (const c of chunks(d.upsertQuotes)) check(await db.from('quotes').upsert(c.map(toQuoteRow)));
  for (const c of chunks(d.deleteQuoteIds)) check(await db.from('quotes').delete().in('id', c));
  for (const c of chunks(d.deleteBookIds)) check(await db.from('books').delete().in('id', c));
}

/** Reads the signed-in user's whole library (row-level security returns only their rows). */
export async function loadLibrary(db: SupabaseClient): Promise<Library> {
  const all = async <T,>(table: string, columns: string): Promise<T[]> => {
    const out: T[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from(table).select(columns).order('id').range(from, from + 999);
      if (error) throw new Error(error.message);
      out.push(...((data ?? []) as T[]));
      if (!data || data.length < 1000) return out;
    }
  };
  const [books, quotes] = await Promise.all([all<BookRow>('books', BOOK_COLUMNS), all<QuoteRow>('quotes', QUOTE_COLUMNS)]);
  return { books: books.map(fromBookRow), quotes: quotes.map(fromQuoteRow) };
}

/**
 * Adds quotes kept only in this browser (from before accounts) to the account's library.
 * A browser book that matches an account book by title and author is merged into it.
 */
export function mergeLocalInto(account: Library, local: Library): Library {
  const accountBookIds = new Set(account.books.map((b) => b.id));
  const byKey = new Map(account.books.map((b) => [`${b.title}\n${b.author ?? ''}`, b]));
  const remap = new Map<string, string>();
  const books = [...account.books];
  for (const b of local.books) {
    if (accountBookIds.has(b.id)) continue;
    const same = byKey.get(`${b.title}\n${b.author ?? ''}`);
    if (same) {
      remap.set(b.id, same.id);
      const keys = [...new Set([...same.sourceKeys, ...b.sourceKeys])];
      if (keys.length !== same.sourceKeys.length) books[books.indexOf(same)] = { ...same, sourceKeys: keys };
    } else books.push(b);
  }
  const accountQuoteIds = new Set(account.quotes.map((q) => q.id));
  const quotes = [
    ...account.quotes,
    ...local.quotes.filter((q) => !accountQuoteIds.has(q.id)).map((q) => (remap.has(q.bookId) ? { ...q, bookId: remap.get(q.bookId)! } : q)),
  ];
  return { books, quotes };
}
