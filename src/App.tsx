import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BrowseView } from './components/BrowseView';
import { ImportView } from './components/ImportView';
import { LibraryView } from './components/LibraryView';
import { QuoteDetail } from './components/QuoteDetail';
import { useHashRoute, navigate } from './lib/router';
import type { Filters, SortKey } from './lib/query';
import { useLibrary } from './lib/store';

export default function App() {
  const { lib, updateQuote, commitImport, reset } = useLibrary();
  const route = useHashRoute();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const [sort, setSort] = useState<SortKey>('newest');
  const libraryScroll = useRef(0);

  const booksById = useMemo(() => new Map(lib.books.map((b) => [b.id, b])), [lib.books]);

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
  } else if (route === '/import') {
    page = <ImportView lib={lib} onCommit={commitImport} onReset={reset} />;
  } else if (route.startsWith('/browse')) {
    page = <BrowseView lib={lib} tab={route.split('/')[2] ?? 'authors'} onShow={showOnly} />;
  } else {
    page = (
      <LibraryView
        lib={lib}
        booksById={booksById}
        query={query}
        setQuery={setQuery}
        filters={filters}
        setFilters={setFilters}
        sort={sort}
        setSort={setSort}
        onOpen={openQuote}
        onFilter={addFilter}
      />
    );
  }

  const tab = route.startsWith('/browse') ? 'browse' : route === '/import' ? 'import' : 'library';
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
