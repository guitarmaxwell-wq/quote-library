import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BookDetail } from './components/BookDetail';
import { BookView } from './components/BookView';
import { DailyQuote } from './components/DailyQuote';
import { FolderView } from './components/FolderView';
import { IdeaView } from './components/IdeaView';
import { FavoritesView } from './components/FavoritesView';
import { useCoverFinder } from './lib/useCovers';
import { useDailyQuote } from './lib/useDailyQuote';
import { BooksView } from './components/BooksView';
import { BrowseView } from './components/BrowseView';
import { ImportView } from './components/ImportView';
import { LibraryView } from './components/LibraryView';
import { QuoteDetail } from './components/QuoteDetail';
import { TitleQueue } from './components/TitleQueue';
import { visibleLibrary } from './lib/books';
import { positionChanges } from './lib/shelf';
import type { MergeResult } from './lib/merge';
import { useHashRoute, navigate } from './lib/router';
import { filterQuotes, type Filters, type SortKey } from './lib/query';
import { useLibrary } from './lib/store';
import { supabase, useSession } from './lib/supabase';
import { SignIn } from './components/SignIn';
import { useTheme } from './lib/theme';
import { autoTag, needsTagging } from './lib/embed/autoTag';
import { embedTexts, onModelProgress } from './lib/embed/client';

const TAGGING_PENDING = 'quote-library:tagging-pending';
function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
function writeFlag(key: string, on: boolean) {
  try {
    if (on) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Signed in (or no Supabase configured): the library. Signed out: the sign-in page. */
export default function App() {
  const { session, linkError } = useSession();
  if (supabase && session === undefined) return <p className="empty">Opening the library…</p>;
  if (supabase && !session) return <SignIn linkError={linkError} />;
  const userId = session?.user.id ?? null;
  return <LibraryApp key={userId ?? 'local'} userId={userId} email={session?.user.email ?? null} />;
}

function LibraryApp({ userId, email }: { userId: string | null; email: string | null }) {
  const {
    lib,
    sync,
    retry,
    legacyCount,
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
  } = useLibrary(userId);
  const route = useHashRoute();
  const { theme, cycle: cycleTheme } = useTheme();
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

  // Covers for the shelf and icons (looked up once per book, in the background).
  const libraryLoaded = sync.state === 'saved' || sync.state === 'local';
  useCoverFinder(visible.books, updateBook, libraryLoaded);

  // Quotation of the Day.
  const daily = useDailyQuote(visible.quotes, sync.state !== 'local', libraryLoaded);

  /** Show quotes one at a time for titling. */
  const startTitling = (ids: string[]) => {
    setTitleIds(ids);
    navigate(ids.length ? '/title' : '/');
  };

  // ---- Auto-tagging (on-device model, free) ----
  // Only quotes in shown books are tagged.
  const untagged = useMemo(() => visible.quotes.filter(needsTagging), [visible.quotes]);
  const [tagRun, setTagRun] = useState(0); // bump to start a run
  const [tagStatus, setTagStatus] = useState<{
    done: number;
    total: number;
    running: boolean;
    error?: string;
    /** Model download progress 0…1, while downloading. */
    download?: number;
  } | null>(null);
  const tagging = useRef(false);

  useEffect(
    () => onModelProgress((f) => setTagStatus((s) => (s?.running ? { ...s, download: f < 1 ? f : undefined } : s))),
    [],
  );

  // If tagging was interrupted (tab closed, page reloaded), pick it up again once the library has
  // loaded (from the account, or from this browser).
  const resumeChecked = useRef(false);
  const libraryReady = sync.state === 'saved' || sync.state === 'local';
  useEffect(() => {
    if (!libraryReady || resumeChecked.current) return;
    resumeChecked.current = true;
    if (readFlag(TAGGING_PENDING) && untagged.length) setTagRun((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryReady]);

  useEffect(() => {
    if (!tagRun || tagging.current || !untagged.length) return;
    tagging.current = true;
    writeFlag(TAGGING_PENDING, true);
    const total = untagged.length;
    setTagStatus({ done: 0, total, running: true });
    autoTag(untagged, applyTagging, (done) => setTagStatus((s) => ({ ...s, done, total, running: true })))
      .then(() => {
        writeFlag(TAGGING_PENDING, false);
        setTagStatus({ done: total, total, running: false });
      })
      .catch((e: unknown) =>
        setTagStatus((s) => ({ done: s?.done ?? 0, total, running: false, error: e instanceof Error ? e.message : String(e) })),
      )
      .finally(() => (tagging.current = false));
    // Runs only when a run is requested, using the library as it is at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tagRun]);

  // Let a "done" message fade after a few seconds.
  useEffect(() => {
    if (tagStatus && !tagStatus.running && !tagStatus.error) {
      const t = setTimeout(() => setTagStatus(null), 4000);
      return () => clearTimeout(t);
    }
  }, [tagStatus]);

  // ---- Meaning-based search ----
  // Only once some quotes have fingerprints, so a device that never tagged doesn't download the model.
  const hasEmbeddings = useMemo(() => visible.quotes.some((q) => q.embedding), [visible.quotes]);
  const [queryVector, setQueryVector] = useState<{ q: string; v: Float32Array } | null>(null);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3 || !hasEmbeddings) return;
    let cancelled = false;
    const t = setTimeout(() => {
      embedTexts([q])
        .then(([v]) => !cancelled && setQueryVector({ q, v }))
        .catch(() => {}); // word search still works
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, hasEmbeddings]);
  const currentQueryVector = queryVector && queryVector.q === query.trim() ? queryVector.v : null;

  /** After an import: tag new quotes in the background and go straight to titling them. */
  const onImport = (m: MergeResult, hideBookIds: ReadonlySet<string>) => {
    commitImport(m, hideBookIds);
    setTagRun((n) => n + 1);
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
      <QuoteDetail
        key={q.id}
        quote={q}
        book={booksById.get(q.bookId)}
        folders={lib.folders ?? []}
        onSave={updateQuote}
        onFilter={addFilter}
        onCreateFolder={createFolder}
        ideas={lib.ideas ?? []}
        quotes={visible.quotes}
        booksById={booksById}
        onLink={link}
        onUnlink={unlink}
        onRenameIdea={nameIdea}
        onOpen={openQuote}
        onTextReworded={() => setTagRun((n) => n + 1)}
      />
    ) : (
      <p className="empty">Quote not found.</p>
    );
  } else if (route.startsWith('/book/')) {
    const b = booksById.get(route.slice(6));
    page = b ? (
      <BookDetail key={b.id} book={b} lib={lib} onUpdateBook={updateBook} onCombine={combine} onShow={showOnly} onRestoreQuote={(id) => updateQuote(id, { removed: false })} />
    ) : (
      <p className="empty">This book no longer exists. It may have been combined into another one.</p>
    );
  } else if (route.startsWith('/shelf/')) {
    const b = booksById.get(route.slice(7));
    page = b ? (
      <BookView key={b.id} book={b} lib={visible} booksById={booksById} onOpen={openQuote} onFilter={addFilter} onUpdateBook={updateBook} />
    ) : (
      <p className="empty">This book isn't on the shelf.</p>
    );
  } else if (route === '/favorites') {
    page = <FavoritesView lib={visible} booksById={booksById} onOpen={openQuote} onFilter={addFilter} />;
  } else if (route.startsWith('/idea/')) {
    const idea = (lib.ideas ?? []).find((x) => x.id === route.slice(6));
    page = idea ? (
      <IdeaView idea={idea} lib={visible} booksById={booksById} onOpen={openQuote} onFilter={addFilter} onRename={nameIdea} />
    ) : (
      <p className="empty">These quotes are no longer linked.</p>
    );
  } else if (route.startsWith('/folder/')) {
    const f = (lib.folders ?? []).find((x) => x.id === route.slice(8));
    page = f ? (
      <FolderView
        key={f.id}
        folder={f}
        lib={visible}
        booksById={booksById}
        onOpen={openQuote}
        onFilter={addFilter}
        onRename={renameFolder}
        onDelete={deleteFolder}
      />
    ) : (
      <p className="empty">This folder no longer exists.</p>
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
    page = (
      <ImportView
        lib={lib}
        onCommit={onImport}
        onReset={reset}
        untaggedCount={untagged.length}
        tagging={!!tagStatus?.running}
        onTag={() => setTagRun((n) => n + 1)}
        email={email}
      />
    );
  } else if (route.startsWith('/browse')) {
    page = (
      <BrowseView
        lib={visible}
        hiddenCount={hiddenCount}
        tab={route.split('/')[2] ?? 'shelf'}
        onShow={showOnly}
        onCreateFolder={createFolder}
        booksById={booksById}
        onReorderShelf={(ids) =>
          positionChanges(visible.books, ids).forEach(({ id, shelfPosition }) => updateBook(id, { shelfPosition }))
        }
      />
    );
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
        queryVector={currentQueryVector}
        theme={theme}
        onTheme={cycleTheme}
        daily={
          daily.quote && !query.trim() && !filters.author && !filters.bookId ? (
            <DailyQuote quote={daily.quote} book={booksById.get(daily.quote.bookId)} holiday={daily.holiday} onOpen={openQuote} />
          ) : null
        }
      />
    );
  }

  const tab =
    route.startsWith('/browse') ||
    route === '/books' ||
    route.startsWith('/book/') ||
    route.startsWith('/shelf/') ||
    route.startsWith('/folder/') ||
    route.startsWith('/idea/') ||
    route === '/favorites'
      ? 'browse'
      : route === '/import'
        ? 'import'
        : 'library';
  const firstLoad = sync.state === 'loading' && !lib.quotes.length && !lib.books.length;
  return (
    <>
      {legacyCount > 0 && (
        <div className="notice-bar">
          <span>
            {legacyCount} {legacyCount === 1 ? 'quote is' : 'quotes are'} saved only in this browser.
          </span>
          <button className="link" onClick={moveLocalIntoAccount}>
            Move to my account
          </button>
        </div>
      )}
      <main className="page">{firstLoad ? <p className="empty">Fetching your library…</p> : page}</main>
      {(sync.state === 'saving' || sync.state === 'error' || sync.state === 'offline') && !tagStatus && (
        <div className={sync.state === 'saving' ? 'tag-status quiet' : 'tag-status error'} role="status">
          {sync.state === 'saving' && <span>Saving…</span>}
          {sync.state === 'error' && <span>Couldn't save your latest changes. They're kept on this device.</span>}
          {sync.state === 'offline' && (
            <span>Can't reach your account. Showing the copy on this device; changes made now won't be saved.</span>
          )}
          {sync.state !== 'saving' && (
            <span className="tag-status-actions">
              <button className="link" onClick={retry}>
                Retry
              </button>
            </span>
          )}
        </div>
      )}
      {tagStatus && (
        <div className={tagStatus.error ? 'tag-status error' : 'tag-status'} role="status">
          {tagStatus.running && tagStatus.download !== undefined && (
            <span>Downloading the theme model (one time)… {Math.round(tagStatus.download * 100)}%</span>
          )}
          {tagStatus.running && tagStatus.download === undefined && (
            <span>
              Finding themes… {tagStatus.done} of {tagStatus.total}
            </span>
          )}
          {!tagStatus.running && !tagStatus.error && <span>Found themes for {tagStatus.total} quotes</span>}
          {tagStatus.error && (
            <>
              <span>Tagging stopped: {tagStatus.error}</span>
              <span className="tag-status-actions">
                <button className="link" onClick={() => setTagRun((n) => n + 1)}>Retry</button>
                <button className="link" onClick={() => setTagStatus(null)}>Dismiss</button>
              </span>
            </>
          )}
        </div>
      )}
      <nav className="tabbar" aria-label="Main">
        <a href="#/" className={tab === 'library' ? 'active' : ''}>Library</a>
        <a href="#/browse/shelf" className={tab === 'browse' ? 'active' : ''}>Browse</a>
        <a href="#/import" className={tab === 'import' ? 'active' : ''}>Import</a>
      </nav>
    </>
  );
}
