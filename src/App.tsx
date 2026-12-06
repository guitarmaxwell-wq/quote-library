import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookDetail } from './components/BookDetail';
import { BooksView } from './components/BooksView';
import { BrowseView } from './components/BrowseView';
import { ImportView } from './components/ImportView';
import { LibraryView } from './components/LibraryView';
import { QuoteDetail } from './components/QuoteDetail';
import { TitleQueue } from './components/TitleQueue';
import { visibleLibrary } from './lib/books';
import type { MergeResult } from './lib/merge';
import { useHashRoute, navigate } from './lib/router';
import { filterQuotes, type Filters, type SortKey } from './lib/query';
import { useLibrary } from './lib/store';

export default function App() {
  const { lib, updateQuote, updateBook, combine, commitImport, reset } = useLibrary();
  const route = useHashRoute();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const [sort, setSort] = useState<SortKey>('newest');
  const libraryScroll = useRef(0);
  const [titleIds, setTitleIds] = useState<string[]>([]);

  // Hidden books are left out of the library, browse and search.
  const visible = useMemo(() => visibleLibrary(lib), [lib]);
  const booksById = useMemo(() => new Map(lib.books.map((b) => [b.id, b])), [lib.books]);
  const quotesById = useMemo(() => new Map(lib.quotes.map((q) => [q.id, q])), [lib.quotes]);
  const hiddenCount = lib.books.length - visible.books.length;
  const untitled = useMemo(
    () => filterQuotes(visible.quotes.filter((q) => !q.title), booksById, '', {}, 'book'),
    [visible.quotes, booksById],
  );

  /** Show quotes one at a time for titling. */
  const startTitling = (ids: string[]) => {
    setTitleIds(ids);
    navigate(ids.length ? '/title' : '/');
  };

  /** After an import, go straight to titling the new untitled quotes in shown books. */
  const onImport = (m: MergeResult, hideBookIds: ReadonlySet<string>) => {
    commitImport(m, hideBookIds);
    const hidden = new Set([...lib.books.filter((b) => b.hidden).map((b) => b.id), ...hideBookIds]);
    startTitling(m.inserts.filter((q) => !q.title && !hidden.has(q.bookId)).map((q) => q.id));
  };

  // Return to the same scroll position after viewing a quote.
  useLayoutEffect(() => {
    window.scrollTo(0, route === '/' ? libraryScroll.current : 0);
  }, [route]);

  const openQuote = (id: string) => {
    libraryScroll.current = window.scrollY;
    navigate(`/q/${id}`);
  };
  /** Add a filter (from a chip) and go to the library. */
  const addFilter = (f: Filters) => {
    setFilters((prev) => ({ ...prev, ...f }));
    libraryScroll.current = 0;
    navigate('/');
  };
  /** Replace all filters (from Browse) and go to the library. */
  const showOnly = (f: Filters) => {
    setFilters(f);
    setQuery('');
    libraryScroll.current = 0;
    navigate('/');
  };

  let page;
  if (route.startsWith('/q/')) {
    const q = lib.quotes.find((x) => x.id === route.slice(3));
    page = q ? (
      <QuoteDetail key={q.id} quote={q} book={booksById.get(q.bookId)} onSave={updateQuote} onFilter={addFilter} />
    ) : (
      <p className="empty">Quote not found.</p>
    );
  } else if (route.startsWith('/book/')) {
    const b = booksById.get(route.slice(6));
    page = b ? (
      <BookDetail key={b.id} book={b} lib={lib} onUpdateBook={updateBook} onCombine={combine} onShow={showOnly} />
    ) : (
      <p className="empty">This book no longer exists. It may have been combined into another one.</p>
    );
  } else if (route === '/books') {
    page = <BooksView lib={lib} onUpdateBook={updateBook} />;
  } else if (route === '/title') {
    page = (
      <TitleQueue
        key={titleIds.join()}
        ids={titleIds}
        quotesById={quotesById}
        booksById={booksById}
        onSave={updateQuote}
        onDone={() => navigate('/')}
      />
    );
  } else if (route === '/import') {
    page = <ImportView lib={lib} onCommit={onImport} onReset={reset} />;
  } else if (route.startsWith('/browse')) {
    page = <BrowseView lib={visible} hiddenCount={hiddenCount} tab={route.split('/')[2] ?? 'authors'} onShow={showOnly} />;
  } else {
    page = (
      <LibraryView
        lib={visible}
        totalQuotes={lib.quotes.length}
        booksById={booksById}
        query={query}
        setQuery={setQuery}
        filters={filters}
        setFilters={setFilters}
        sort={sort}
        setSort={setSort}
        onOpen={openQuote}
        onFilter={addFilter}
        untitledCount={untitled.length}
        onTitleUntitled={() => startTitling(untitled.map((q) => q.id))}
      />
    );
  }

  const tab =
    route.startsWith('/browse') || route === '/books' || route.startsWith('/book/')
      ? 'browse'
      : route === '/import'
        ? 'import'
        : 'library';
  return (
    <>
      <main className="page">{page}</main>
      <nav className="tabbar" aria-label="Main">
        <a href="#/" className={tab === 'library' ? 'active' : ''}>Library</a>
        <a href="#/browse/authors" className={tab === 'browse' ? 'active' : ''}>Browse</a>
        <a href="#/import" className={tab === 'import' ? 'active' : ''}>Import</a>
      </nav>
    </>
  );
}
