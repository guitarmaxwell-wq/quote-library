import { useMemo, type ReactNode } from 'react';
import { relatedByMeaning } from '../lib/embed/search';
import { THEME_LABELS, type ThemeChoice } from '../lib/theme';
import { authorLabel, filterQuotes, SORT_LABELS, type Filters, type SortKey } from '../lib/query';
import type { Book, Library } from '../lib/types';
import { QuoteCard } from './QuoteCard';
import { shortTitle } from '../lib/titles';

interface Props {
  /** Visible books and quotes only. */
  lib: Library;
  /** Including hidden books, to tell "empty" apart from "everything hidden". */
  totalQuotes: number;
  booksById: Map<string, Book>;
  query: string;
  setQuery: (q: string) => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  sort: SortKey;
  setSort: (s: SortKey) => void;
  onOpen: (id: string) => void;
  onFilter: (f: Filters) => void;
  untitledCount: number;
  onTitleUntitled: () => void;
  /** Meaning fingerprint of the current search, once computed; null for word-only search. */
  queryVector: Float32Array | null;
  theme: ThemeChoice;
  onTheme: () => void;
  /** The Quotation of the Day box, shown under the masthead. */
  daily?: ReactNode;
}

export function LibraryView({ lib, totalQuotes, booksById, query, setQuery, filters, setFilters, sort, setSort, onOpen, onFilter, untitledCount, onTitleUntitled, queryVector, theme, onTheme, daily }: Props) {
  const results = useMemo(
    () => filterQuotes(lib.quotes, booksById, query, filters, sort),
    [lib.quotes, booksById, query, filters, sort],
  );
  // Quotes that match by meaning but not by words, within the same author/book filters.
  const related = useMemo(() => {
    if (!queryVector) return [];
    const inFilters = filterQuotes(lib.quotes, booksById, '', filters, sort);
    return relatedByMeaning(queryVector, inFilters, new Set(results.map((q) => q.id)));
  }, [queryVector, lib.quotes, booksById, filters, sort, results]);

  const clear = (k: keyof Filters) => {
    const next = { ...filters };
    delete next[k];
    setFilters(next);
  };

  if (!lib.quotes.length && totalQuotes > 0) {
    return (
      <>
        <Masthead count={0} theme={theme} onTheme={onTheme} />
        <div className="empty">
          <p>All your books are hidden.</p>
          <a className="button" href="#/books">Choose books to show</a>
        </div>
      </>
    );
  }

  if (!lib.quotes.length) {
    return (
      <>
        <Masthead count={0} theme={theme} onTheme={onTheme} />
        <div className="empty">
          <p>No quotations yet. The presses await.</p>
          <a className="button" href="#/import">Import highlights</a>
        </div>
      </>
    );
  }

  return (
    <>
      <Masthead count={lib.quotes.length} theme={theme} onTheme={onTheme} />
      {daily}
      <header className="search-bar">
        <input
          type="search"
          placeholder="Search the archive…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search"
        />
        {(filters.author !== undefined || filters.bookId) && (
          <div className="filters">
            {filters.author !== undefined && (
              <button className="filter active" onClick={() => clear('author')} aria-label="Show all authors">
                <span className="filter-text">{authorLabel(filters.author || null)}</span>
                <span aria-hidden className="filter-icon">×</span>
              </button>
            )}
            {filters.bookId && (
              <button className="filter active" onClick={() => clear('bookId')} aria-label="Show all books">
                <span className="filter-text">{shortTitle(booksById.get(filters.bookId)?.title ?? '')}</span>
                <span aria-hidden className="filter-icon">×</span>
              </button>
            )}
          </div>
        )}
        <div className="result-row">
          <span>
            {results.length} {results.length === 1 ? 'quote' : 'quotes'}
            {related.length > 0 && ` · ${related.length} related`}
          </span>
          <label className="sort">
            <span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                <option key={k} value={k}>{SORT_LABELS[k]}</option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {untitledCount > 0 && (
        <button className="untitled-banner" onClick={onTitleUntitled}>
          <span>
            {untitledCount} untitled {untitledCount === 1 ? 'quote' : 'quotes'}
          </span>
          <span>Title them ›</span>
        </button>
      )}

      <div className="list">
        {results.map((q) => (
          <QuoteCard key={q.id} quote={q} book={booksById.get(q.bookId)} onOpen={onOpen} onFilter={onFilter} />
        ))}
        {!results.length && !related.length && <p className="empty">Nothing matches.</p>}
      </div>

      {related.length > 0 && (
        <>
          <h2 className="related-heading">{results.length ? 'Related by meaning' : 'No exact matches — related by meaning'}</h2>
          <div className="list">
            {related.map((q) => (
              <QuoteCard key={q.id} quote={q} book={booksById.get(q.bookId)} onOpen={onOpen} onFilter={onFilter} />
            ))}
          </div>
        </>
      )}
    </>
  );
}

/** Newspaper-style nameplate with a dateline: "Vol. I · Tuesday, December 8, 2026 · 92 Quotations". */
function Masthead({ count, theme, onTheme }: { count: number; theme: ThemeChoice; onTheme: () => void }) {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  return (
    <div className="masthead">
      <a className="home-link" href="/home/">Home</a>
      <button className="edition-toggle" onClick={onTheme} title="Switch between light, dark and your device's setting">
        {THEME_LABELS[theme]}
      </button>
      <h1 className="masthead-title">The Quote Library</h1>
      <div className="dateline">
        <span>Vol. I</span>
        <span>{today}</span>
        <span>
          {count} {count === 1 ? 'Quotation' : 'Quotations'}
        </span>
      </div>
    </div>
  );
}
