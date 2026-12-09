import { useState } from 'react';
import { mergeImport, type MergeResult } from '../lib/merge';
import { ConfirmButton } from './ConfirmButton';
import { combineResults, parseImportFile } from '../lib/notebook';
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

  const onFiles = async (list: FileList | null) => {
    const files = list ? [...list] : [];
    if (!files.length) return;
    setError(null);
    try {
      const results: ParseResult[] = [];
      const unreadable: string[] = [];
      // My Clippings.txt first, so its dated highlights win over the same ones from notebook pages.
      const ordered = [...files].sort((a, b) => Number(/\.html?$/i.test(a.name)) - Number(/\.html?$/i.test(b.name)));
      for (const f of ordered) {
        const r = parseImportFile(await f.text(), parseClippings);
        if (!r.quotes.length && r.skipped.malformed) unreadable.push(f.name);
        results.push(r);
      }
      if (unreadable.length === files.length) {
        setError(
          `Couldn't find highlights in ${unreadable.join(', ')}. Choose My Clippings.txt, or a notebook page saved as "Webpage, HTML only".`,
        );
        return;
      }
      const parsed = combineResults(results);
      const fileName = files.length === 1 ? files[0].name : `${files.length} files`;
      setPreview({ fileName, parsed, merge: mergeImport(lib, parsed) });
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
        Choose <code>documents/My Clippings.txt</code> from your Kindle, and/or Amazon notebook pages. Files are read on
        this device; nothing is saved until you confirm.
      </p>
      <details className="help">
        <summary>Saving a notebook page</summary>
        <ol className="muted small">
          <li>Open read.amazon.com/notebook and select a book on the left.</li>
          <li>Press Ctrl+S (Cmd+S on a Mac) and save as <strong>Webpage, HTML only</strong>.</li>
          <li>Repeat for each book, then choose all the saved pages here at once.</li>
        </ol>
      </details>

      <label className="button file">
        Choose files…
        <input
          type="file"
          multiple
          accept=".txt,.html,.htm,text/plain,text/html"
          onChange={(e) => {
            onFiles(e.target.files);
            e.target.value = '';
          }}
        />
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
      {(parsed.warnings ?? []).map((w) => (
        <p key={w} className="warning small">
          {w}
        </p>
      ))}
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
