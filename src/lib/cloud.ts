// Saving the library to Supabase. The app keeps the whole library in memory (it's small); after
// each change, the difference from the last saved state is pushed: changed or new rows are
// upserted, removed rows are deleted. A failed push simply leaves the difference in place, so the
// next push (or Retry) sends it again.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Mark } from './marks';
import type { Book, Folder, Idea, Library, Note, Quote } from './types';

// ---- Row mapping (database snake_case <-> app camelCase). user_id is never sent: the database
// fills it from the signed-in user on insert, and row-level security checks it. ----

export interface BookRow {
  id: string;
  title: string;
  author: string | null;
  hidden: boolean;
  source_keys: string[];
  translators: string[] | null;
  cover_url: string | null;
  cover_colors: string[] | null;
  cover_checked_at: string | null;
  notes: Note[];
  finished_on: string[];
  page_count: number | null;
  pages_checked_at: string | null;
  shelf_position: number | null;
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
  notes: Note[];
  folder_ids: string[];
  idea_ids: string[];
  removed: boolean;
  marks: Mark[];
  created_at: string;
  updated_at: string;
}

export interface IdeaRow {
  id: string;
  name: string | null;
  created_at: string;
}

export interface FolderRow {
  id: string;
  name: string;
  position: number;
  created_at: string;
}

export const BOOK_COLUMNS = 'id,title,author,hidden,source_keys,translators,cover_url,cover_colors,cover_checked_at,notes,finished_on,page_count,pages_checked_at,shelf_position,created_at';
export const QUOTE_COLUMNS =
  'id,book_id,source_key,text,title,subjects,auto_subjects,embedding,tag_version,page,location_start,location_end,highlighted_at,kindle_note_raw,title_edited,subjects_edited,favorite,personal_note,notes,folder_ids,idea_ids,removed,marks,created_at,updated_at';
export const FOLDER_COLUMNS = 'id,name,position,created_at';
export const IDEA_COLUMNS = 'id,name,created_at';

export const toBookRow = (b: Book): BookRow => ({
  id: b.id,
  title: b.title,
  author: b.author,
  hidden: b.hidden,
  source_keys: b.sourceKeys,
  translators: b.translators,
  cover_url: b.coverUrl,
  cover_colors: b.coverColors,
  cover_checked_at: b.coverCheckedAt,
  notes: b.notes,
  finished_on: b.finishedOn,
  page_count: b.pageCount,
  pages_checked_at: b.pagesCheckedAt,
  shelf_position: b.shelfPosition,
  created_at: b.createdAt,
});

export const fromBookRow = (r: BookRow): Book => ({
  id: r.id,
  title: r.title,
  author: r.author,
  hidden: r.hidden,
  sourceKeys: r.source_keys ?? [],
  translators: r.translators ?? null,
  coverUrl: r.cover_url ?? null,
  coverColors: r.cover_colors ?? null,
  coverCheckedAt: r.cover_checked_at ?? null,
  notes: Array.isArray(r.notes) ? r.notes : [],
  finishedOn: r.finished_on ?? [],
  pageCount: r.page_count ?? null,
  pagesCheckedAt: r.pages_checked_at ?? null,
  shelfPosition: r.shelf_position ?? null,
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
  notes: q.notes,
  folder_ids: q.folderIds,
  idea_ids: q.ideaIds,
  removed: q.removed,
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
  notes: Array.isArray(r.notes) ? r.notes : [],
  folderIds: r.folder_ids ?? [],
  ideaIds: r.idea_ids ?? [],
  removed: r.removed ?? false,
  marks: Array.isArray(r.marks) ? r.marks : [],
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toFolderRow = (f: Folder): FolderRow => ({ id: f.id, name: f.name, position: f.position, created_at: f.createdAt });
export const fromFolderRow = (r: FolderRow): Folder => ({ id: r.id, name: r.name, position: r.position, createdAt: r.created_at });
export const toIdeaRow = (i: Idea): IdeaRow => ({ id: i.id, name: i.name, created_at: i.createdAt });
export const fromIdeaRow = (r: IdeaRow): Idea => ({ id: r.id, name: r.name, createdAt: r.created_at });

// ---- Differences between two library states ----

export interface LibraryDiff {
  upsertBooks: Book[];
  upsertQuotes: Quote[];
  upsertFolders: Folder[];
  upsertIdeas: Idea[];
  deleteBookIds: string[];
  deleteQuoteIds: string[];
  deleteFolderIds: string[];
  deleteIdeaIds: string[];
}

function diffRows<T extends { id: string }>(saved: T[], current: T[]): { upsert: T[]; remove: string[] } {
  const savedById = new Map(saved.map((x) => [x.id, x]));
  const currentIds = new Set(current.map((x) => x.id));
  return {
    upsert: current.filter((x) => savedById.get(x.id) !== x),
    remove: saved.filter((x) => !currentIds.has(x.id)).map((x) => x.id),
  };
}

/**
 * What changed from `saved` to `current`. The app updates rows immutably, so a changed row is a
 * different object; unchanged rows are the same object and are skipped.
 */
export function diffLibraries(saved: Library, current: Library): LibraryDiff {
  const books = diffRows(saved.books, current.books);
  const quotes = diffRows(saved.quotes, current.quotes);
  const folders = diffRows(saved.folders ?? [], current.folders ?? []);
  const ideas = diffRows(saved.ideas ?? [], current.ideas ?? []);
  return {
    upsertBooks: books.upsert,
    upsertQuotes: quotes.upsert,
    upsertFolders: folders.upsert,
    upsertIdeas: ideas.upsert,
    deleteBookIds: books.remove,
    deleteQuoteIds: quotes.remove,
    deleteFolderIds: folders.remove,
    deleteIdeaIds: ideas.remove,
  };
}

export const isEmptyDiff = (d: LibraryDiff) =>
  !d.upsertBooks.length &&
  !d.upsertQuotes.length &&
  !d.upsertFolders.length &&
  !d.upsertIdeas.length &&
  !d.deleteBookIds.length &&
  !d.deleteQuoteIds.length &&
  !d.deleteFolderIds.length &&
  !d.deleteIdeaIds.length;

const CHUNK = 500;
const chunks = <T,>(items: T[]) => Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) => items.slice(i * CHUNK, (i + 1) * CHUNK));

/** Sends a difference to Supabase. Order matters: books exist before their quotes are written. */
export async function pushDiff(db: SupabaseClient, d: LibraryDiff): Promise<void> {
  const check = ({ error }: { error: { message: string } | null }) => {
    if (error) throw new Error(error.message);
  };
  for (const c of chunks(d.upsertFolders)) check(await db.from('folders').upsert(c.map(toFolderRow)));
  for (const c of chunks(d.upsertIdeas)) check(await db.from('ideas').upsert(c.map(toIdeaRow)));
  for (const c of chunks(d.upsertBooks)) check(await db.from('books').upsert(c.map(toBookRow)));
  for (const c of chunks(d.upsertQuotes)) check(await db.from('quotes').upsert(c.map(toQuoteRow)));
  for (const c of chunks(d.deleteQuoteIds)) check(await db.from('quotes').delete().in('id', c));
  for (const c of chunks(d.deleteBookIds)) check(await db.from('books').delete().in('id', c));
  for (const c of chunks(d.deleteFolderIds)) check(await db.from('folders').delete().in('id', c));
  for (const c of chunks(d.deleteIdeaIds)) check(await db.from('ideas').delete().in('id', c));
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
  const [books, quotes, folders, ideas] = await Promise.all([
    all<BookRow>('books', BOOK_COLUMNS),
    all<QuoteRow>('quotes', QUOTE_COLUMNS),
    all<FolderRow>('folders', FOLDER_COLUMNS),
    all<IdeaRow>('ideas', IDEA_COLUMNS),
  ]);
  return {
    books: books.map(fromBookRow),
    quotes: quotes.map(fromQuoteRow),
    folders: folders.map(fromFolderRow),
    ideas: ideas.map(fromIdeaRow),
  };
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
  const folderIds = new Set((account.folders ?? []).map((f) => f.id));
  const folders = [...(account.folders ?? []), ...(local.folders ?? []).filter((f) => !folderIds.has(f.id))];
  const ideaIds = new Set((account.ideas ?? []).map((i) => i.id));
  const ideas = [...(account.ideas ?? []), ...(local.ideas ?? []).filter((i) => !ideaIds.has(i.id))];
  return { books, quotes, folders, ideas };
}
