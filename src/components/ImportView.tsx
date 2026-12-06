import { useState } from 'react';
import { mergeImport, type MergeResult } from '../lib/merge';
import { ConfirmButton } from './ConfirmButton';
import { parseClippings } from '../lib/parser';
import { authorLabel } from '../lib/query';
import type { Library, ParseResult } from '../lib/types';

interface Props {
  lib: Library;
  onCommit: (m: MergeResult, hideBookIds: ReadonlySet<string>) => void;
  onReset: () => void;
  untaggedCount: number;
  tagging: boolean;
  onTag: () => void;
}

interface Preview {
  fileName: string;
  parsed: ParseResult;
  merge: MergeResult;
}

export function ImportView({ lib, onCommit, onReset, untaggedCount, tagging, onTag }: Props) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const parsed = parseClippings(await file.text());
      setPreview({ fileName: file.name, parsed, merge: mergeImport(lib, parsed) });
    } catch (e) {
      setError(String(e));
    }
  };

  const confirm = (hideBookIds: ReadonlySet<string>) => {
    if (!preview) return;
    onCommit(preview.merge, hideBookIds); // App takes it from here (titling, then library)
    setPreview(null);
  };

  return (
    <div className="import">
      <h1 className="page-title">Import</h1>
      <p className="muted">
        Plug in your Kindle and choose <code>documents/My Clippings.txt</code>. It's read on this device; nothing is
        saved until you confirm.
      </p>

      <label className="button file">
        Choose file…
        <input type="file" accept=".txt,text/plain" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {error && <p className="error">{error}</p>}

      {preview && (
        <PreviewPanel
          key={preview.fileName + preview.merge.inserts.length}
          p={preview}
          lib={lib}
          onConfirm={confirm}
          onCancel={() => setPreview(null)}
        />
      )}

      {untaggedCount > 0 && !preview && (
        <p className="muted small tag-note">
          {untaggedCount} {untaggedCount === 1 ? 'quote has' : 'quotes have'} no themes yet.{' '}
          <button className="link" disabled={tagging} onClick={onTag}>
            {tagging ? 'Finding themes…' : 'Find themes now'}
          </button>
        </p>
      )}

      <details className="danger">
        <summary>Local data</summary>
        <p className="muted">
          {lib.quotes.length} quotes in {lib.books.length} books, stored in this browser for now.
        </p>
        <ConfirmButton
          label="Clear local library"
          danger
          disabled={!lib.quotes.length}
          message={
            <>
              Delete all {lib.quotes.length} quotes and {lib.books.length} books stored in this browser, including your
              titles and notes? This can't be undone. Your My Clippings.txt file isn't affected.
            </>
          }
          confirmLabel="Delete everything"
          onConfirm={onReset}
        />
      </details>
    </div>
  );
}

function PreviewPanel({
  p,
  lib,
  onConfirm,
  onCancel,
}: {
  p: Preview;
  lib: Library;
  onConfirm: (hideBookIds: ReadonlySet<string>) => void;
  onCancel: () => void;
}) {
  const { merge, parsed } = p;
  const [hide, setHide] = useState<Set<string>>(new Set());
  const s = parsed.skipped;
  const skippedTotal = s.bookmarks + s.clippingLimit + s.duplicates + s.empty + s.malformed;
  const nothing = !merge.inserts.length && !merge.updates.length;

  const hiddenBookIds = new Set([...lib.books.filter((b) => b.hidden).map((b) => b.id), ...hide]);
  const intoHidden = merge.inserts.filter((q) => hiddenBookIds.has(q.bookId)).length;
  const quotesPerNewBook = (id: string) => merge.inserts.filter((q) => q.bookId === id).length;
  const toggle = (id: string, show: boolean) =>
    setHide((prev) => {
      const next = new Set(prev);
      if (show) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="preview">
      <h2>{p.fileName}</h2>
      <dl className="stats">
        <div><dt>New</dt><dd>{merge.inserts.length}</dd></div>
        <div><dt>Updated</dt><dd>{merge.updates.length}</dd></div>
        <div><dt>Unchanged</dt><dd>{merge.unchanged}</dd></div>
        <div><dt>Skipped</dt><dd>{skippedTotal}</dd></div>
        <div><dt>Orphan notes</dt><dd>{parsed.orphanNotes.length}</dd></div>
        <div><dt>New books</dt><dd>{merge.newBooks.length}</dd></div>
      </dl>
      {skippedTotal > 0 && (
        <p className="muted small">
          Skipped: {s.bookmarks} bookmarks · {s.clippingLimit} clipping-limit · {s.duplicates} older duplicates
          {s.empty ? ` · ${s.empty} empty` : ''}
          {s.malformed ? ` · ${s.malformed} unreadable` : ''}
        </p>
      )}
      {intoHidden > 0 && (
        <p className="muted small">
          {intoHidden} of the new quotes are in hidden books. They'll be saved but won't appear in your library.
        </p>
      )}
      {merge.newBooks.length > 0 && (
        <>
          <h3>New books</h3>
          <p className="muted small">Untick books you don't want in your library. You can change this later.</p>
          <ul className="checklist">
            {merge.newBooks.map((b) => (
              <li key={b.id}>
                <label>
                  <input type="checkbox" checked={!hide.has(b.id)} onChange={(e) => toggle(b.id, e.target.checked)} />
                  <span className={hide.has(b.id) ? 'is-hidden' : ''}>
                    <em>{b.title}</em> — {authorLabel(b.author)}{' '}
                    <span className="muted small">({quotesPerNewBook(b.id)})</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      {parsed.orphanNotes.length > 0 && (
        <>
          <h3>Notes with no matching highlight</h3>
          <p className="muted small">These will be saved as untitled quotes.</p>
          <ul className="plain">
            {parsed.orphanNotes.map((n, i) => (
              <li key={i}>
                “{n.text}” <span className="muted small">— {n.bookKey.split('\n')[0]}{n.locationStart != null ? `, loc. ${n.locationStart}` : ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="actions">
        <button className="button" onClick={() => onConfirm(hide)} disabled={nothing}>
          {nothing ? 'Nothing to import' : 'Import'}
        </button>
        <button className="button secondary" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}
