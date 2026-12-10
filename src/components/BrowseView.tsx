import { useEffect, useMemo, useRef, useState } from 'react';
import { joinNames } from '../lib/authors';
import { colorsOf, inkOn } from '../lib/covers';
import { authorLabel, countBy, type Filters } from '../lib/query';
import { navigate } from '../lib/router';
import type { Book, Folder, Library } from '../lib/types';
import { BookIcon } from './BookIcon';
import { shortTitle } from '../lib/titles';

interface Props {
  /** Visible books and quotes only. */
  lib: Library;
  hiddenCount: number;
  tab: string;
  onShow: (f: Filters) => void;
  onCreateFolder: (name: string) => string;
}

const surname = (author: string | null) => (author ? author.replace(/,.*$/, '').trim().split(' ').pop()! : '￿');

export function BrowseView({ lib, hiddenCount, tab, onShow, onCreateFolder }: Props) {
  const perBook = useMemo(() => countBy(lib.quotes, (q) => [q.bookId]), [lib.quotes]);
  const current = tab === 'authors' || tab === 'folders' ? tab : 'shelf';

  return (
    <div className="browse">
      <h1 className="page-title">Browse</h1>
      <div className="segmented" role="tablist">
        {(['shelf', 'authors', 'folders'] as const).map((t) => (
          <a key={t} href={`#/browse/${t}`} role="tab" aria-selected={current === t} className={current === t ? 'active' : ''}>
            {t === 'shelf' ? 'Shelf' : t === 'authors' ? 'Authors' : 'Folders'}
          </a>
        ))}
      </div>

      {current === 'shelf' && <Bookshelf books={lib.books} perBook={perBook} />}
      {current === 'authors' && <Authors lib={lib} perBook={perBook} onShow={onShow} />}
      {current === 'folders' && <FolderList lib={lib} onCreate={onCreateFolder} />}

      <a className="manage-link" href="#/books">
        Manage books{hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ''} ›
      </a>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The shelf: one spine per book, in its cover's colours. Tap a spine to take the book out.
// ---------------------------------------------------------------------------

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(360);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

/** Spine size from the book: thicker with more quotes, height varies a little by title. */
function spineSize(book: Book, quotes: number) {
  let h = 0;
  for (const ch of book.title) h = (h * 33 + ch.charCodeAt(0)) | 0;
  return { width: Math.round(30 + Math.min(22, Math.log2(1 + quotes) * 4)), height: 150 + (Math.abs(h) % 5) * 10 };
}

function Bookshelf({ books, perBook }: { books: Book[]; perBook: Map<string, number> }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const [pulling, setPulling] = useState<string | null>(null);
  const ordered = useMemo(
    () => [...books].sort((a, b) => surname(a.author).localeCompare(surname(b.author)) || a.title.localeCompare(b.title)),
    [books],
  );

  // Fill each shelf until the next spine wouldn't fit.
  const rows: Book[][] = [];
  let row: Book[] = [];
  let used = 0;
  for (const b of ordered) {
    const w = spineSize(b, perBook.get(b.id) ?? 0).width + 3;
    if (row.length && used + w > width - 8) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(b);
    used += w;
  }
  if (row.length) rows.push(row);

  const open = (id: string) => {
    setPulling(id);
    // Let the spine slide out before opening the book.
    setTimeout(() => navigate(`/shelf/${id}`), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
  };

  if (!books.length) return <p className="empty">No books on the shelf yet. Import some highlights.</p>;

  return (
    <div className="bookshelf" ref={ref}>
      {rows.map((r, i) => (
        <div className="shelf-row" key={i}>
          {r.map((b) => {
            const n = perBook.get(b.id) ?? 0;
            const { width: w, height: h } = spineSize(b, n);
            const [main, second] = colorsOf(b);
            return (
              <button
                key={b.id}
                className={pulling === b.id ? 'spine pulling' : 'spine'}
                style={{ width: w, height: h, background: main, color: inkOn(main), ['--band' as string]: second }}
                onClick={() => open(b.id)}
                aria-label={`${b.title} by ${authorLabel(b.author)}, ${n} ${n === 1 ? 'quote' : 'quotes'}`}
              >
                <span className="spine-title">{shortTitle(b.title)}</span>
                <span className="spine-author">{surname(b.author) === '￿' ? '' : surname(b.author)}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Authors: main authors only, so every translation of Tolstoy is under Tolstoy.
// ---------------------------------------------------------------------------

function Authors({ lib, perBook, onShow }: { lib: Library; perBook: Map<string, number>; onShow: (f: Filters) => void }) {
  const groups = useMemo(() => {
    const m = new Map<string, Book[]>();
    for (const b of lib.books) {
      const k = b.author ?? '';
      m.set(k, [...(m.get(k) ?? []), b]);
    }
    return [...m.entries()].sort(([a], [b]) => surname(a || null).localeCompare(surname(b || null)));
  }, [lib.books]);

  return (
    <ul className="rows">
      {groups.map(([author, books]) => {
        const total = books.reduce((n, b) => n + (perBook.get(b.id) ?? 0), 0);
        return (
          <li key={author}>
            <details>
              <summary>
                <span>{authorLabel(author || null)}</span>
                <span className="count">{total}</span>
              </summary>
              <ul className="rows nested">
                <li>
                  <button onClick={() => onShow({ author })}>
                    <span>All quotes</span>
                    <span className="count">{total}</span>
                  </button>
                </li>
                {books.map((b) => (
                  <li key={b.id}>
                    <button onClick={() => navigate(`/shelf/${b.id}`)}>
                      <span className="book-line">
                        <BookIcon book={b} />
                        <span>
                          <em>{shortTitle(b.title)}</em>
                          {b.translators?.length ? (
                            <small className="muted translators"> translated by {joinNames(b.translators)}</small>
                          ) : null}
                        </span>
                      </span>
                      <span className="count">{perBook.get(b.id) ?? 0}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Folders: my own groupings.
// ---------------------------------------------------------------------------

function FolderList({ lib, onCreate }: { lib: Library; onCreate: (name: string) => string }) {
  const [name, setName] = useState('');
  const counts = useMemo(() => countBy(lib.quotes, (q) => q.folderIds), [lib.quotes]);
  const folders: Folder[] = useMemo(
    () => [...(lib.folders ?? [])].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
    [lib.folders],
  );

  return (
    <>
      {folders.length === 0 && (
        <p className="muted folder-intro">
          Make your own folders to sort quotes however you like (for their message, for the writing, for love…). Add a
          quote to folders from its page.
        </p>
      )}
      <ul className="rows">
        {folders.map((f) => (
          <li key={f.id}>
            <button onClick={() => navigate(`/folder/${f.id}`)}>
              <span className="folder-name">▤ {f.name}</span>
              <span className="count">{counts.get(f.id) ?? 0}</span>
            </button>
          </li>
        ))}
      </ul>
      <form
        className="new-folder-row"
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          if (!n) return;
          if (!folders.some((f) => f.name.toLowerCase() === n.toLowerCase())) onCreate(n);
          setName('');
        }}
      >
        <label className="field">
          <span>New folder</span>
          <input value={name} placeholder="e.g. The writing" onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="button secondary" type="submit" disabled={!name.trim()}>
          Add folder
        </button>
      </form>
    </>
  );
}
