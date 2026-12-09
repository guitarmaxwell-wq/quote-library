import { useMemo, useState } from 'react';
import { filterQuotes, type Filters } from '../lib/query';
import { navigate } from '../lib/router';
import type { Book, Folder, Library } from '../lib/types';
import { ConfirmButton } from './ConfirmButton';
import { QuoteCard } from './QuoteCard';

interface Props {
  folder: Folder;
  lib: Library;
  booksById: Map<string, Book>;
  onOpen: (id: string) => void;
  onFilter: (f: Filters) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
}

/** One of my folders: its quotes, newest first, with rename and delete. */
export function FolderView({ folder, lib, booksById, onOpen, onFilter, onRename, onDelete }: Props) {
  const [name, setName] = useState(folder.name);
  const quotes = useMemo(
    () => filterQuotes(lib.quotes.filter((q) => q.folderIds.includes(folder.id)), booksById, '', {}, 'newest'),
    [lib.quotes, booksById, folder.id],
  );
  const renamed = name.trim() && name.trim() !== folder.name;

  return (
    <div className="folder-view">
      <button className="link back" onClick={() => history.back()}>‹ Back to folders</button>
      <form
        className="folder-head"
        onSubmit={(e) => {
          e.preventDefault();
          if (renamed) onRename(folder.id, name);
        }}
      >
        <input className="folder-title" value={name} aria-label="Folder name" onChange={(e) => setName(e.target.value)} />
        {renamed && (
          <button className="button secondary" type="submit">
            Rename
          </button>
        )}
      </form>
      <p className="muted small">
        {quotes.length} {quotes.length === 1 ? 'quotation' : 'quotations'}. Add or remove quotes from a quote's page.
      </p>
      <div className="list">
        {quotes.map((q) => (
          <QuoteCard key={q.id} quote={q} book={booksById.get(q.bookId)} onOpen={onOpen} onFilter={onFilter} />
        ))}
        {!quotes.length && <p className="empty">This folder is empty.</p>}
      </div>
      <details className="danger">
        <summary>Delete folder</summary>
        <ConfirmButton
          label="Delete this folder"
          danger
          message={<>Delete the folder “{folder.name}”? Its quotes stay in your library; they just leave this folder.</>}
          confirmLabel="Delete folder"
          onConfirm={() => {
            onDelete(folder.id);
            navigate('/browse/folders');
          }}
        />
      </details>
    </div>
  );
}
