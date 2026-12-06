import { useMemo } from 'react';
import { authorLabel, countBy, displayTag, type Filters } from '../lib/query';
import type { Library } from '../lib/types';

interface Props {
  /** Visible books and quotes only. */
  lib: Library;
  hiddenCount: number;
  tab: string;
  onShow: (f: Filters) => void;
}

export function BrowseView({ lib, hiddenCount, tab, onShow }: Props) {
  const perBook = useMemo(() => countBy(lib.quotes, (q) => [q.bookId]), [lib.quotes]);
  const books = useMemo(() => [...lib.books].sort((a, b) => a.title.localeCompare(b.title)), [lib.books]);

  return (
    <div className="browse">
      <h1 className="page-title">Browse</h1>
      <div className="segmented" role="tablist">
        {['authors', 'books', 'subjects'].map((t) => (
          <a key={t} href={`#/browse/${t}`} role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''}>
            {t[0].toUpperCase() + t.slice(1)}
          </a>
        ))}
      </div>

      {tab === 'authors' && <Authors lib={lib} perBook={perBook} onShow={onShow} />}

      {tab === 'books' && (
        <ul className="rows">
          {books.map((b) => (
            <li key={b.id}>
              <button onClick={() => onShow({ bookId: b.id })}>
                <span>
                  <em>{b.title}</em>
                  <small className="muted"> {authorLabel(b.author)}</small>
                </span>
                <span className="count">{perBook.get(b.id) ?? 0}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {tab === 'subjects' && <Subjects lib={lib} onShow={onShow} />}

      <a className="manage-link" href="#/books">
        Manage books{hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ''} ›
      </a>
    </div>
  );
}

function Authors({ lib, perBook, onShow }: { lib: Library; perBook: Map<string, number>; onShow: (f: Filters) => void }) {
  const groups = useMemo(() => {
    const m = new Map<string, typeof lib.books>();
    for (const b of lib.books) {
      const k = b.author ?? '';
      m.set(k, [...(m.get(k) ?? []), b]);
    }
    return [...m.entries()].sort(([a], [b]) => (a || '￿').localeCompare(b || '￿'));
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
                    <button onClick={() => onShow({ author, bookId: b.id })}>
                      <em>{b.title}</em>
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

function Subjects({ lib, onShow }: { lib: Library; onShow: (f: Filters) => void }) {
  const counts = useMemo(
    () => [...countBy(lib.quotes, (q) => q.subjects).entries()].sort(([a], [b]) => a.localeCompare(b)),
    [lib.quotes],
  );
  if (!counts.length) return <p className="empty">No subjects yet. Add #tags to your Kindle notes.</p>;
  return (
    <div className="chips cloud">
      {counts.map(([s, n]) => (
        <button key={s} className="chip" onClick={() => onShow({ subject: s })}>
          {displayTag(s)} <span className="count">{n}</span>
        </button>
      ))}
    </div>
  );
}
