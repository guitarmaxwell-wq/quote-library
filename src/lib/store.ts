import { useCallback, useEffect, useRef, useState } from 'react';
import { combineBooks } from './books';
import { linkQuotes, renameIdea, unlinkQuote } from './ideas';
import { diffLibraries, isEmptyDiff, loadLibrary, mergeLocalInto, pushDiff } from './cloud';
import { applyMerge, type MergeResult } from './merge';
import { splitAuthors } from './authors';
import { bookKey } from './parser';
import { supabase } from './supabase';
import type { Book, Library, Quote } from './types';

/** Library kept only in this browser (before accounts, or when Supabase isn't configured). */
const LOCAL_KEY = 'quote-library:v1';
/** A copy of the account's library on this device: opens instantly and stays readable offline. */
const cacheKey = (userId: string) => `quote-library:cache:${userId}`;
const EMPTY: Library = { books: [], quotes: [], folders: [], ideas: [] };

/** Bring data saved by older versions of the app up to the current shape. */
function migrate(lib: Library): Library {
  for (const b of lib.books as Partial<Book>[]) {
    b.hidden ??= false;
    b.sourceKeys ??= [bookKey(b.title!, b.author ?? null)];
  }
  const byId = new Map(lib.books.map((b) => [b.id, b]));
  for (const q of lib.quotes as (Partial<Quote> & { page: unknown })[]) {
    // Pages used to be stored as numbers; they're now labels like "14" or "xxvi".
    if (typeof q.page === 'number') q.page = String(q.page);
    q.sourceKey ??= byId.get(q.bookId!)?.sourceKeys[0] ?? '';
    if (q.autoSubjects === undefined) q.autoSubjects = null;
    if (q.embedding === undefined) q.embedding = null;
    if (q.tagVersion === undefined) q.tagVersion = null;
    q.marks ??= [];
    q.folderIds ??= [];
    q.ideaIds ??= [];
    q.removed ??= false;
    if (!q.notes) {
      // The old single personal note becomes the first dated note.
      q.notes = q.personalNote?.trim()
        ? [{ id: crypto.randomUUID(), text: q.personalNote.trim(), createdAt: q.updatedAt ?? new Date().toISOString(), struck: false }]
        : [];
    }
  }
  for (const b of lib.books as Partial<Book>[]) {
    if (b.translators === undefined) b.translators = null;
    b.coverUrl ??= null;
    b.coverColors ??= null;
    b.coverCheckedAt ??= null;
    b.notes ??= [];
    b.finishedOn ??= [];
    b.pageCount ??= null;
    b.pagesCheckedAt ??= null;
    b.shelfPosition ??= null;
  }
  lib.folders ??= [];
  lib.ideas ??= [];
  return upgradeLibrary(lib);
}

/**
 * Upgrades rows saved before the main-author/translator split. Returns new objects only for rows
 * that changed, so they are saved to the account like any other edit.
 */
export function upgradeLibrary(lib: Library): Library {
  let changed = false;
  const books = lib.books.map((b) => {
    if (b.translators !== null) return b;
    changed = true;
    const { author, translators } = splitAuthors(b.author);
    return { ...b, author, translators };
  });
  return changed ? { ...lib, books } : lib;
}

function read(key: string): Library | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? migrate(JSON.parse(raw) as Library) : null;
  } catch {
    return null;
  }
}

function write(key: string, lib: Library) {
  try {
    localStorage.setItem(key, JSON.stringify(lib));
  } catch {
    /* storage full or blocked: the account still has everything */
  }
}

export type BookPatch = Partial<
  Pick<Book, 'title' | 'author' | 'translators' | 'hidden' | 'coverUrl' | 'coverColors' | 'coverCheckedAt' | 'notes' | 'finishedOn' | 'pageCount' | 'pagesCheckedAt' | 'shelfPosition'>
>;

export type SyncState =
  | { state: 'local' } //    no account: this browser only
  | { state: 'loading' } //  fetching the account's library
  | { state: 'saved' }
  | { state: 'saving' }
  | { state: 'error'; message: string } // the last save failed; changes are kept and retried
  | { state: 'offline'; message: string }; // couldn't load; showing this device's copy, read-only to the account

/**
 * The library and everything that changes it. Signed in, changes save to Supabase automatically
 * (shortly after each change) and a copy is kept on the device; without Supabase configured,
 * everything stays in this browser as before.
 */
export function useLibrary(userId: string | null) {
  const cloud = !!supabase && !!userId;
  const [lib, setLib] = useState<Library>(() => (userId ? read(cacheKey(userId)) : read(LOCAL_KEY)) ?? EMPTY);
  const [sync, setSync] = useState<SyncState>(cloud ? { state: 'loading' } : { state: 'local' });
  const [legacy, setLegacy] = useState<Library | null>(() => (cloud ? read(LOCAL_KEY) : null));

  // The last library state the account is known to have. Pushes send the difference from it.
  const saved = useRef<Library | null>(null);
  const current = useRef(lib);
  current.current = lib;
  const pushing = useRef(false);

  // ---- Load the account's library when signing in (or switching accounts) ----
  const load = useCallback(async () => {
    if (!supabase || !userId) return;
    setSync({ state: 'loading' });
    try {
      const fromAccount = await loadLibrary(supabase);
      saved.current = fromAccount;
      // Upgraded rows differ from what the account has, so they get saved back.
      setLib(upgradeLibrary(fromAccount));
      setSync({ state: 'saved' });
    } catch (e) {
      // Keep showing this device's copy; nothing is pushed until the account has loaded,
      // so an old copy can never overwrite or delete newer data.
      saved.current = null;
      setSync({ state: 'offline', message: e instanceof Error ? e.message : String(e) });
    }
  }, [userId]);

  useEffect(() => {
    if (!cloud || !userId) {
      saved.current = null;
      setSync({ state: 'local' });
      setLib(read(LOCAL_KEY) ?? EMPTY);
      return;
    }
    setLib(read(cacheKey(userId)) ?? EMPTY);
    setLegacy(read(LOCAL_KEY));
    void load();
  }, [cloud, userId, load]);

  // ---- Save changes ----
  const push = useCallback(async () => {
    if (!supabase || !saved.current || pushing.current) return;
    const target = current.current;
    const diff = diffLibraries(saved.current, target);
    if (isEmptyDiff(diff)) {
      setSync((s) => (s.state === 'saving' || s.state === 'error' ? { state: 'saved' } : s));
      return;
    }
    pushing.current = true;
    setSync({ state: 'saving' });
    try {
      await pushDiff(supabase, diff);
      saved.current = target;
      setSync({ state: 'saved' });
    } catch (e) {
      setSync({ state: 'error', message: e instanceof Error ? e.message : String(e) });
      return;
    } finally {
      pushing.current = false;
    }
    if (current.current !== target) void push(); // more changes arrived while saving
  }, []);

  useEffect(() => {
    if (userId) write(cacheKey(userId), lib);
    else if (!supabase) write(LOCAL_KEY, lib);
    if (!cloud) return;
    const t = setTimeout(() => void push(), 600);
    return () => clearTimeout(t);
  }, [lib, cloud, userId, push]);

  // Coming back online: finish loading, or send what's waiting.
  useEffect(() => {
    if (!cloud) return;
    const on = () => void (saved.current ? push() : load());
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [cloud, push, load]);

  const retry = useCallback(() => void (saved.current ? push() : load()), [push, load]);

  // ---- Changes ----
  const updateQuote = useCallback((id: string, patch: Partial<Quote>) => {
    const updatedAt = new Date().toISOString();
    setLib((l) => ({ ...l, quotes: l.quotes.map((q) => (q.id === id ? { ...q, ...patch, updatedAt } : q)) }));
  }, []);

  const updateBook = useCallback((id: string, patch: BookPatch) => {
    setLib((l) => ({ ...l, books: l.books.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
  }, []);

  // ---- Folders ----
  const createFolder = useCallback((name: string): string => {
    const id = crypto.randomUUID();
    setLib((l) => {
      const folders = l.folders ?? [];
      const position = folders.reduce((max, f) => Math.max(max, f.position + 1), 0);
      return { ...l, folders: [...folders, { id, name: name.trim(), position, createdAt: new Date().toISOString() }] };
    });
    return id;
  }, []);

  const renameFolder = useCallback((id: string, name: string) => {
    setLib((l) => ({ ...l, folders: (l.folders ?? []).map((f) => (f.id === id ? { ...f, name: name.trim() } : f)) }));
  }, []);

  /** Deletes a folder; its quotes stay in the library, just no longer in that folder. */
  const deleteFolder = useCallback((id: string) => {
    const updatedAt = new Date().toISOString();
    setLib((l) => ({
      ...l,
      folders: (l.folders ?? []).filter((f) => f.id !== id),
      quotes: l.quotes.map((q) => (q.folderIds.includes(id) ? { ...q, folderIds: q.folderIds.filter((x) => x !== id), updatedAt } : q)),
    }));
  }, []);

  // ---- Ideas (linked quotes) ----
  const link = useCallback((quoteId: string, otherId: string, ideaId?: string) => setLib((l) => linkQuotes(l, quoteId, otherId, ideaId)), []);
  const unlink = useCallback((quoteId: string, ideaId: string) => setLib((l) => unlinkQuote(l, quoteId, ideaId)), []);
  const nameIdea = useCallback((ideaId: string, name: string) => setLib((l) => renameIdea(l, ideaId, name)), []);

  /** Store on-device tagging results (themes + meaning fingerprint). */
  const applyTagging = useCallback(
    (results: { id: string; autoSubjects: string[]; embedding: string; tagVersion: string }[]) => {
      const byId = new Map(results.map((r) => [r.id, r]));
      setLib((l) => ({
        ...l,
        quotes: l.quotes.map((q) => {
          const r = byId.get(q.id);
          return r ? { ...q, autoSubjects: r.autoSubjects, embedding: r.embedding, tagVersion: r.tagVersion } : q;
        }),
      }));
    },
    [],
  );

  const combine = useCallback((keepId: string, mergeId: string) => setLib((l) => combineBooks(l, keepId, mergeId)), []);

  const commitImport = useCallback(
    (m: MergeResult, hideBookIds: ReadonlySet<string>) => setLib((l) => applyMerge(l, m, hideBookIds)),
    [],
  );

  /** Deletes the whole library (in the account too, when signed in). */
  const reset = useCallback(() => setLib(EMPTY), []);

  /** Moves quotes kept only in this browser (from before accounts) into the account. */
  const moveLocalIntoAccount = useCallback(() => {
    const local = read(LOCAL_KEY);
    if (!local) return;
    setLib((l) => mergeLocalInto(l, local));
    try {
      // Kept under another name rather than deleted, just in case.
      localStorage.setItem(`${LOCAL_KEY}:moved-${new Date().toISOString().slice(0, 10)}`, localStorage.getItem(LOCAL_KEY) ?? '');
      localStorage.removeItem(LOCAL_KEY);
    } catch {
      /* ignore */
    }
    setLegacy(null);
  }, []);

  const legacyCount = legacy?.quotes.length ?? 0;
  return {
    lib,
    sync,
    retry,
    canEdit: !cloud || sync.state !== 'offline',
    legacyCount: sync.state === 'saved' || sync.state === 'saving' || sync.state === 'error' ? legacyCount : 0,
    moveLocalIntoAccount,
    updateQuote,
    updateBook,
    createFolder,
    renameFolder,
    deleteFolder,
    link,
    unlink,
    nameIdea,
    applyTagging,
    combine,
    commitImport,
    reset,
  };
}
