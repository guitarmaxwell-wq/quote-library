import type { Mark } from './marks';

// ---- Parser output (pure data from My Clippings.txt) ----

export interface ParsedBook {
  /** Stable key: title + author. Used to match books across imports. */
  key: string;
  title: string;
  /** Normalized "First Last" (several authors joined with ", "); null if missing. */
  author: string | null;
  /** Cover image of this edition, when the source has one (Amazon notebook pages). */
  coverUrl?: string | null;
}

export interface ParsedQuote {
  bookKey: string;
  text: string;
  title: string | null;
  subjects: string[];
  page: string | null;
  locationStart: number | null;
  locationEnd: number | null;
  /** ISO timestamp, or null if the Kindle date couldn't be parsed. */
  highlightedAt: string | null;
  kindleNoteRaw: string | null;
  /** True for a note that matched no highlight (kept as a standalone quote). */
  orphan: boolean;
}

export interface SkippedCounts {
  bookmarks: number;
  clippingLimit: number;
  /** Older versions of edited highlights, and older versions of edited notes. */
  duplicates: number;
  /** Highlights or notes with no text. */
  empty: number;
  /** Entries we couldn't make sense of. */
  malformed: number;
}

export interface ParseResult {
  books: ParsedBook[];
  /** All quotes to import, including orphan notes. */
  quotes: ParsedQuote[];
  skipped: SkippedCounts;
  /** Subset of `quotes` that are orphan notes, for the import preview. */
  orphanNotes: ParsedQuote[];
  /** Problems worth showing in the import preview (e.g. a notebook page saved before all highlights loaded). */
  warnings?: string[];
}

// ---- Stored library (mirrors the planned Supabase schema, camelCased) ----

export interface Book {
  id: string;
  title: string;
  author: string | null;
  createdAt: string;
  /** Hidden books stay in the database but are left out of the library, browse and search. */
  hidden: boolean;
  /**
   * Kindle title lines (as book keys) that belong to this book. Usually one; several when
   * different editions were combined into one book.
   */
  sourceKeys: string[];
  /**
   * Translators/editors listed after the main author on Kindle ("Leo Tolstoy, Richard Pevear, …").
   * `author` is then just the main author, so filtering by author groups every translation.
   * null until split from an older combined author string.
   */
  translators: string[] | null;
  /** Cover image (Open Library or Amazon), or null when none was found. */
  coverUrl: string | null;
  /** Colours taken from the cover, darkest first, for spines and icons. */
  coverColors: string[] | null;
  /** When a cover lookup was last tried (so a miss isn't retried on every load). */
  coverCheckedAt: string | null;
  /** Dated notes on the book itself, oldest first. */
  notes: Note[];
  /** Days I finished the book (YYYY-MM-DD), oldest first; several for rereads. */
  finishedOn: string[];
  /** Number of pages (Open Library, or set by me); sizes the spine. */
  pageCount: number | null;
  /** When a page-count lookup was last tried. */
  pagesCheckedAt: string | null;
  /** Where I put the book on the shelf (0 = first); null until I move books around. */
  shelfPosition: number | null;
}

/** A dated note on a quote or book, like a comment. Can't be edited; striking it out hides the text. */
export interface Note {
  id: string;
  text: string;
  createdAt: string;
  struck: boolean;
}

/** One of my own folders for sorting quotes by hand. */
export interface Folder {
  id: string;
  name: string;
  position: number;
  createdAt: string;
}

/** Quotes I linked because they say the same thing in different words. */
export interface Idea {
  id: string;
  /** Optional line naming the shared idea. */
  name: string | null;
  createdAt: string;
}

export interface Quote {
  id: string;
  bookId: string;
  /**
   * The Kindle edition this quote came from (book key of its title line). Locations are only
   * comparable within one edition, so imports match quotes by this, not by bookId.
   */
  sourceKey: string;
  text: string;
  title: string | null;
  /** My own tags (from #tags in Kindle notes, or edited in the app). */
  subjects: string[];
  /** Themes matched on the device, for search; null until tagged (or after the text changes). */
  autoSubjects: string[] | null;
  /** Meaning fingerprint of the text (int8, base64) for meaning-based search. */
  embedding: string | null;
  /** Which model/theme list produced autoSubjects and embedding; re-tag when it differs. */
  tagVersion: string | null;
  page: string | null;
  locationStart: number | null;
  locationEnd: number | null;
  highlightedAt: string | null;
  kindleNoteRaw: string | null;
  titleEdited: boolean;
  subjectsEdited: boolean;
  favorite: boolean;
  /** Older single free-text note; kept for history, shown as the first dated note. */
  personalNote: string | null;
  /** Dated notes, oldest first. */
  notes: Note[];
  /** Folders this quote is in. */
  folderIds: string[];
  /** Ideas (groups of linked quotes) this quote is in. */
  ideaIds: string[];
  /**
   * Removed by me: left out everywhere, but kept so a later import recognises it and doesn't
   * add it back. Can be brought back from Book settings.
   */
  removed: boolean;
  /** Passages I've highlighted within the quote in the app. */
  marks: Mark[];
  createdAt: string;
  updatedAt: string;
}

export interface Library {
  books: Book[];
  quotes: Quote[];
  /** My folders (missing in libraries saved by older versions). */
  folders?: Folder[];
  /** My linked ideas (missing in libraries saved by older versions). */
  ideas?: Idea[];
}
