import { useMemo, useState } from 'react';
import { joinNames } from '../lib/authors';
import { authorLabel, countBy, type Filters } from '../lib/query';
import { navigate } from '../lib/router';
import type { Book, Folder, Library } from '../lib/types';
import { BookIcon } from './BookIcon';
import { Bookshelf } from './Bookshelf';
import { ideaLabel } from '../lib/ideas';
import { shortTitle } from '../lib/titles';

interface Props {
  /** Visible books and quotes only. */
  lib: Library;
  hiddenCount: number;
  tab: string;
  onShow: (f: Filters) => void;
  onCreateFolder: (name: string) => string;
  onReorderShelf: (ids: string[]) => void;
  booksById: Map<string, Book>;
}

const surname = (author: string | null) => (author ? author.replace(/,.*$/, '').trim().split(' ').pop()! : '￿');

export function BrowseView({ lib, hiddenCount, tab, onShow, onCreateFolder, onReorderShelf, booksById }: Props) {
  const perBook = useMemo(() => countBy(lib.quotes, (q) => [q.bookId]), [lib.quotes]);
  const current = tab === 'authors' || tab === 'folders' || tab === 'ideas' ? tab : 'shelf';

  return (
    <div className="browse">
      <h1 className="page-title">Browse</h1>
      <div className="segmented" role="tablist">
        {(['shelf', 'authors', 'folders', 'ideas'] as const).map((t) => (
          <a key={t} href={`#/browse/${t}`} role="tab" aria-selected={current === t} className={current === t ? 'active' : ''}>
            {t === 'shelf' ? 'Shelf' : t === 'authors' ? 'Authors' : t === 'folders' ? 'Folders' : 'Ideas'}
          </a>
        ))}
      </div>

      {current === 'shelf' && <Bookshelf books={lib.books} perBook={perBook} onReorder={onReorderShelf} />}
      {current === 'authors' && <Authors lib={lib} perBook={perBook} onShow={onShow} />}
      {current === 'folders' && <FolderList lib={lib} onCreate={onCreateFolder} />}
      {current === 'ideas' && <IdeaList lib={lib} booksById={booksById} />}

      <a className="manage-link" href="#/books">
        Manage books{hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ''} ›
      </a>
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
      <ul className="rows">
        <li>
          <button onClick={() => navigate('/favorites')}>
            <span className="folder-name">★ Favorites</span>
            <span className="count">{lib.quotes.filter((q) => q.favorite).length}</span>
          </button>
        </li>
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
          <input value={name} placeholder="Folder name" onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="button secondary" type="submit" disabled={!name.trim()}>
          Add folder
        </button>
      </form>
    </>
  );
}

// ---------------------------------------------------------------------------
// Ideas: groups of quotes I linked because they say the same thing.
// ---------------------------------------------------------------------------

function IdeaList({ lib, booksById }: { lib: Library; booksById: Map<string, Book> }) {
  const counts = useMemo(() => countBy(lib.quotes, (q) => q.ideaIds), [lib.quotes]);
  const ideas = useMemo(
    () => (lib.ideas ?? []).filter((i) => (counts.get(i.id) ?? 0) > 1).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [lib.ideas, counts],
  );
  if (!ideas.length) return <p className="empty">No linked quotes yet.</p>;
  return (
    <ul className="rows">
      {ideas.map((i) => (
        <li key={i.id}>
          <button onClick={() => navigate(`/idea/${i.id}`)}>
            <span className={i.name ? 'folder-name' : 'folder-name unnamed'}>{ideaLabel(i, lib.quotes, booksById)}</span>
            <span className="count">{counts.get(i.id) ?? 0}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
