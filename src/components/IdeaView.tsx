import { useMemo } from 'react';
import { quotesInIdea } from '../lib/ideas';
import type { Filters } from '../lib/query';
import type { Book, Idea, Library } from '../lib/types';
import { IdeaName } from './LinkedQuotes';
import { QuoteCard } from './QuoteCard';

interface Props {
  idea: Idea;
  lib: Library;
  booksById: Map<string, Book>;
  onOpen: (id: string) => void;
  onFilter: (f: Filters) => void;
  onRename: (id: string, name: string) => void;
}

/** One idea: every quote I've linked to it, side by side. */
export function IdeaView({ idea, lib, booksById, onOpen, onFilter, onRename }: Props) {
  const quotes = useMemo(() => quotesInIdea(lib.quotes, idea.id), [lib.quotes, idea.id]);
  return (
    <div className="folder-view">
      <button className="link back" onClick={() => history.back()}>‹ Back</button>
      <div className="folder-head">
        <IdeaName key={idea.id} idea={idea} onRename={onRename} className="folder-title" />
      </div>
      <div className="list">
        {quotes.map((q) => (
          <QuoteCard key={q.id} quote={q} book={booksById.get(q.bookId)} onOpen={onOpen} onFilter={onFilter} />
        ))}
      </div>
    </div>
  );
}
