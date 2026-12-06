import { useCallback, useEffect, useState } from 'react';
import { applyMerge, type MergeResult } from './merge';
import type { Library, Quote } from './types';

// Temporary local persistence until Supabase (build step 4).
const KEY = 'quote-library:v1';

function load(): Library {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const lib = JSON.parse(raw) as Library;
      // Pages used to be stored as numbers; they're now labels like "14" or "xxvi".
      for (const q of lib.quotes) if (typeof q.page === 'number') q.page = String(q.page);
      return lib;
    }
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

  const commitImport = useCallback((m: MergeResult) => setLib((l) => applyMerge(l, m)), []);
  const reset = useCallback(() => setLib({ books: [], quotes: [] }), []);

  return { lib, updateQuote, commitImport, reset };
}
