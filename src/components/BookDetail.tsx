import { useMemo, useState } from 'react';
import { sourceLabel } from '../lib/books';
import { ConfirmButton } from './ConfirmButton';
import { BookIcon } from './BookIcon';
import { authorLabel, type Filters } from '../lib/query';
import { splitNames } from '../lib/authors';
import type { BookPatch } from '../lib/store';
import type { Book, Library } from '../lib/types';

interface Props {
  book: Book;
  lib: Library;
  onUpdateBook: (id: string, patch: BookPatch) => void;
  onCombine: (keepId: string, mergeId: string) => void;
  onShow: (f: Filters) => void;
  onRestoreQuote: (id: string) => void;
}

/** The book's cover: shows it, and lets me paste the right edition's image or look one up again. */
function CoverSection({ book, onUpdateBook }: { book: Book; onUpdateBook: Props['onUpdateBook'] }) {
  const [link, setLink] = useState('');
  const url = link.trim();
  const valid = /^https:\/\/\S+$/i.test(url);
  return (
    <section className="section">
      <h2 className="section-title">Cover</h2>
      <div className="cover-edit">
        <BookIcon book={book} size="medium" />
        <div className="cover-edit-form">
          <p className="muted small">
            Wrong edition? On Amazon or Goodreads, right-click (or long-press) the cover and copy the image
            address, then paste it here.
          </p>
          <input
            value={link}
            inputMode="url"
            placeholder="https://…jpg"
            aria-label="Cover image address"
            onChange={(e) => setLink(e.target.value)}
          />
          <div className="cover-edit-buttons">
            <button
              className="button"
              disabled={!valid}
              onClick={() => {
                onUpdateBook(book.id, { coverUrl: url, coverColors: null, coverCheckedAt: new Date().toISOString() });
                setLink('');
              }}
            >
              Use this cover
            </button>
            <button
              className="link"
              onClick={() => onUpdateBook(book.id, { coverUrl: null, coverColors: null, coverCheckedAt: null })}
            >
              Look it up again
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function BookDetail({ book, lib, onUpdateBook, onCombine, onShow, onRestoreQuote }: Props) {
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author ?? '');
  const initialTranslators = (book.translators ?? []).join(', ');
  const [translators, setTranslators] = useState(initialTranslators);
  const [otherId, setOtherId] = useState('');

  const count = lib.quotes.filter((q) => q.bookId === book.id && !q.removed).length;
  const removed = lib.quotes.filter((q) => q.bookId === book.id && q.removed);
  const others = useMemo(
    () => lib.books.filter((b) => b.id !== book.id).sort((a, b) => a.title.localeCompare(b.title)),
    [lib.books, book.id],
  );
  // Put likely editions (same first word of the title) at the top of the list.
  const firstWord = book.title.toLowerCase().split(/\W+/).find((w) => w.length > 2 && w !== 'the') ?? '';
  const likely = others.filter((b) => firstWord && b.title.toLowerCase().includes(firstWord));
  const rest = others.filter((b) => !likely.includes(b));

  const dirty = title.trim() !== book.title || author.trim() !== (book.author ?? '') || translators !== initialTranslators;

  const other = lib.books.find((b) => b.id === otherId);
  const otherCount = other ? lib.quotes.filter((q) => q.bookId === other.id).length : 0;

  return (
    <div className="detail">
      <div className="detail-top">
        <button className="link back" onClick={() => history.back()}>‹ Back</button>
        <button className="link" onClick={() => onShow({ bookId: book.id })}>
          Show {count} {count === 1 ? 'quote' : 'quotes'} ›
        </button>
      </div>

      <label className="field">
        <span>Title</span>
        <input className="title-input" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="field">
        <span>Author</span>
        <input value={author} placeholder="Unknown author" onChange={(e) => setAuthor(e.target.value)} />
      </label>
      <label className="field">
        <span>
          Translated by <small>(comma-separated; leave empty for none)</small>
        </span>
        <input value={translators} placeholder="e.g. Richard Pevear, Larissa Volokhonsky" onChange={(e) => setTranslators(e.target.value)} />
      </label>
      <p className="muted small">
        Books are grouped and filtered by their main author, so every translation of a writer sits together.
      </p>
      <button
        className="button"
        disabled={!dirty || !title.trim()}
        onClick={() =>
          onUpdateBook(book.id, {
            title: title.trim(),
            author: author.trim() || null,
            translators: splitNames(translators),
          })
        }
      >
        Save
      </button>

      <label className="toggle-row">
        <input type="checkbox" checked={!book.hidden} onChange={(e) => onUpdateBook(book.id, { hidden: !e.target.checked })} />
        <span>
          Show in my library
          <small className="muted"> {book.hidden ? '— hidden; quotes are kept' : ''}</small>
        </span>
      </label>

      <CoverSection book={book} onUpdateBook={onUpdateBook} />

      {removed.length > 0 && (
        <section className="section">
          <h2 className="section-title">Removed quotes</h2>
          <p className="muted small">Left out of your library, and skipped when you import again.</p>
          <ul className="plain removed-list">
            {removed.map((q) => (
              <li key={q.id}>
                <span className="removed-text">“{q.text.length > 140 ? q.text.slice(0, 140) + '…' : q.text}”</span>{' '}
                <button className="link small" onClick={() => onRestoreQuote(q.id)}>
                  Bring back
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section">
        <h2 className="section-title">Combine editions</h2>
        <p className="muted small">
          Highlighted the same book in two editions? Pick the other one to move its quotes into{' '}
          <em>{book.title}</em>.
        </p>
        <div className="combine">
          <select value={otherId} onChange={(e) => setOtherId(e.target.value)} aria-label="Other edition">
            <option value="">Choose a book…</option>
            {likely.length > 0 && (
              <optgroup label="Possibly the same book">
                {likely.map((b) => (
                  <option key={b.id} value={b.id}>{b.title} — {authorLabel(b.author)}</option>
                ))}
              </optgroup>
            )}
            <optgroup label={likely.length ? 'Other books' : 'Books'}>
              {rest.map((b) => (
                <option key={b.id} value={b.id}>{b.title} — {authorLabel(b.author)}</option>
              ))}
            </optgroup>
          </select>
        </div>
        <div className="combine-confirm">
          <ConfirmButton
            key={otherId}
            label="Combine"
            disabled={!other}
            message={
              other && (
                <>
                  Move {otherCount} {otherCount === 1 ? 'quote' : 'quotes'} from <em>{other.title}</em> into{' '}
                  <em>{book.title}</em>? <em>{other.title}</em> will be removed as a separate book, and future imports
                  from that edition will go into <em>{book.title}</em>.
                </>
              )
            }
            confirmLabel="Combine"
            onConfirm={() => {
              if (!other) return;
              onCombine(book.id, other.id);
              setOtherId('');
            }}
          />
        </div>
      </section>

      {book.sourceKeys.length > 1 && (
        <section className="section">
          <h2 className="section-title">Kindle editions</h2>
          <ul className="plain muted small">
            {book.sourceKeys.map((k) => {
              const n = lib.quotes.filter((q) => q.bookId === book.id && q.sourceKey === k).length;
              return (
                <li key={k}>
                  {sourceLabel(k)} · {n} {n === 1 ? 'quote' : 'quotes'}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
