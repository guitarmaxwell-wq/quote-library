import { useMemo, useState } from 'react';
import { closestQuotes } from '../lib/embed/search';
import { quotesInIdea } from '../lib/ideas';
import { authorLabel, filterQuotes } from '../lib/query';
import { shortTitle } from '../lib/titles';
import type { Book, Idea, Quote } from '../lib/types';

interface Props {
  quote: Quote;
  ideas: Idea[];
  /** Visible quotes, to link to and to show. */
  quotes: Quote[];
  booksById: Map<string, Book>;
  onLink: (quoteId: string, otherId: string, ideaId?: string) => void;
  onUnlink: (quoteId: string, ideaId: string) => void;
  onRename: (ideaId: string, name: string) => void;
  onOpen: (id: string) => void;
}

const excerpt = (text: string) => (text.length > 140 ? `${text.slice(0, 140).replace(/\s+\S*$/, '')}…` : text);

/** One quote in a list of linked or linkable quotes. */
export function QuoteRow({ quote, book, onClick }: { quote: Quote; book: Book | undefined; onClick: () => void }) {
  return (
    <button className="quote-row" onClick={onClick}>
      <span className="quote-row-title">{quote.title || 'Untitled'}</span>
      <span className="quote-row-text">{excerpt(quote.text)}</span>
      <span className="quote-row-source">
        <i>{book ? shortTitle(book.title) : 'Unknown book'}</i> · {authorLabel(book?.author ?? null)}
      </span>
    </button>
  );
}

/** The ideas this quote shares with others, and linking it to more quotes. */
export function LinkedQuotes({ quote, ideas, quotes, booksById, onLink, onUnlink, onRename, onOpen }: Props) {
  // Which idea the picker adds to; null starts a new idea; undefined means the picker is closed.
  const [picking, setPicking] = useState<string | null | undefined>(undefined);
  const mine = ideas.filter((i) => quote.ideaIds.includes(i.id));

  return (
    <section className="linked">
      <h2 className="section-title">Linked</h2>
      {mine.map((idea) => (
        <div className="idea-group" key={idea.id}>
          <IdeaName idea={idea} onRename={onRename} />
          <ul className="idea-quotes">
            {quotesInIdea(quotes, idea.id)
              .filter((q) => q.id !== quote.id)
              .map((q) => (
                <li key={q.id}>
                  <QuoteRow quote={q} book={booksById.get(q.bookId)} onClick={() => onOpen(q.id)} />
                  <button className="link unlink" onClick={() => onUnlink(q.id, idea.id)}>
                    Unlink
                  </button>
                </li>
              ))}
          </ul>
          {picking === idea.id ? (
            <Picker quote={quote} idea={idea} quotes={quotes} booksById={booksById} onPick={(id) => { onLink(quote.id, id, idea.id); setPicking(undefined); }} onClose={() => setPicking(undefined)} />
          ) : (
            <button className="link add-link" onClick={() => setPicking(idea.id)}>
              + Add a quote
            </button>
          )}
        </div>
      ))}
      {picking === null ? (
        <Picker quote={quote} idea={null} quotes={quotes} booksById={booksById} onPick={(id) => { onLink(quote.id, id); setPicking(undefined); }} onClose={() => setPicking(undefined)} />
      ) : (
        <button className="chip add" onClick={() => setPicking(null)}>
          + Link a quote
        </button>
      )}
    </section>
  );
}

/** The idea's optional name, edited in place. */
export function IdeaName({ idea, onRename, className = 'idea-name' }: { idea: Idea; onRename: (id: string, name: string) => void; className?: string }) {
  const [name, setName] = useState(idea.name ?? '');
  const save = () => {
    if (name.trim() !== (idea.name ?? '')) onRename(idea.id, name);
  };
  return (
    <input
      className={className}
      value={name}
      placeholder="Name"
      aria-label="Name of this idea"
      onChange={(e) => setName(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

/** Choose a quote to link: the closest in meaning first, or search for one. */
function Picker({
  quote,
  idea,
  quotes,
  booksById,
  onPick,
  onClose,
}: {
  quote: Quote;
  idea: Idea | null;
  quotes: Quote[];
  booksById: Map<string, Book>;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const skip = useMemo(
    () => new Set([quote.id, ...(idea ? quotesInIdea(quotes, idea.id).map((q) => q.id) : [])]),
    [quote.id, idea, quotes],
  );
  const suggestions = useMemo(() => closestQuotes(quote, quotes, skip, 5), [quote, quotes, skip]);
  const results = useMemo(
    () => (query.trim() ? filterQuotes(quotes, booksById, query, {}, 'newest').filter((q) => !skip.has(q.id)).slice(0, 30) : suggestions),
    [query, quotes, booksById, skip, suggestions],
  );

  return (
    <div className="link-picker">
      <div className="link-picker-head">
        <input type="search" autoFocus value={query} placeholder="Search your quotes" onChange={(e) => setQuery(e.target.value)} />
        <button className="link" onClick={onClose}>
          Cancel
        </button>
      </div>
      <ul className="idea-quotes">
        {results.map((q) => (
          <li key={q.id}>
            <QuoteRow quote={q} book={booksById.get(q.bookId)} onClick={() => onPick(q.id)} />
          </li>
        ))}
        {query.trim() && !results.length && <li className="muted small">Nothing matches.</li>}
      </ul>
    </div>
  );
}
