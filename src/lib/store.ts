import { useCallback, useEffect, useState } from 'react';
import { combineBooks } from './books';
import { applyMerge, type MergeResult } from './merge';
import { bookKey } from './parser';
import type { Book, Library, Quote } from './types';

// Temporary local persistence until Supabase (build step 4).
const KEY = 'quote-library:v1';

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
  }
  return lib;
}

function load(): Library {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw) as Library);
  } catch {
    /* ignore */
  }
  return { books: [], quotes: [] };
}

export function useLibrary() {
  const [lib, setLib] = useState<Library>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(lib));
    } catch {
      /* ignore */
    }
  }, [lib]);

  const updateQuote = useCallback((id: string, patch: Partial<Quote>) => {
    const updatedAt = new Date().toISOString();
    setLib((l) => ({ ...l, quotes: l.quotes.map((q) => (q.id === id ? { ...q, ...patch, updatedAt } : q)) }));
  }, []);

  const updateBook = useCallback((id: string, patch: Partial<Pick<Book, 'title' | 'author' | 'hidden'>>) => {
    setLib((l) => ({ ...l, books: l.books.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
  }, []);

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
  const reset = useCallback(() => setLib({ books: [], quotes: [] }), []);

  return { lib, updateQuote, updateBook, applyTagging, combine, commitImport, reset };
}
