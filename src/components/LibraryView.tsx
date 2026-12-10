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

  const authors = useMemo(() => [...new Set(lib.books.map((b) => b.author ?? ''))].sort(), [lib.books]);
  const books = useMemo(
    () =>
      lib.books
        .filter((b) => filters.author === undefined || (b.author ?? '') === filters.author)
        .sort((a, b) => a.title.localeCompare(b.title)),
    [lib.books, filters.author],
  );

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
          placeholder="Search the archive — a word, a theme, a book…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search"
        />
        <div className="filters">
          <FilterSelect
            label="Author"
            value={filters.author}
            options={authors.map((a) => [a, authorLabel(a || null)])}
            onChange={(v) => (v === undefined ? clear('author') : setFilters({ ...filters, author: v, bookId: undefined }))}
          />
          <FilterSelect
            label="Book"
            value={filters.bookId}
            options={books.map((b) => [b.id, shortTitle(b.title)])}
            onChange={(v) => (v === undefined ? clear('bookId') : setFilters({ ...filters, bookId: v }))}
          />
        </div>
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
      <button className="edition-toggle" onClick={onTheme} title="Switch between light, dark and your device's setting">
        {THEME_LABELS[theme]}
      </button>
      <h1 className="masthead-title">The Quote Library</h1>
      <p className="masthead-motto">All the passages fit to keep</p>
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

/** A chip that is a native <select> — thumb-friendly on phones. */
function FilterSelect(props: {
  label: string;
  value: string | undefined;
  options: [string, string][];
  onChange: (v: string | undefined) => void;
}) {
  const active = props.value !== undefined;
  const current = props.options.find(([v]) => v === props.value)?.[1];
  return (
    <label className={active ? 'filter active' : 'filter'}>
      <span className="filter-text">{active ? current ?? props.label : props.label}</span>
      <span aria-hidden className="filter-icon">{active ? '×' : '▾'}</span>
      <select
        aria-label={`Filter by ${props.label}`}
        value={props.value ?? '__all'}
        onChange={(e) => props.onChange(e.target.value === '__all' ? undefined : e.target.value)}
      >
        <option value="__all">All {props.label.toLowerCase()}s</option>
        {props.options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </label>
  );
}
