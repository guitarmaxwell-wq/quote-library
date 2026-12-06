import { useState } from 'react';
import { mergeImport, type MergeResult } from '../lib/merge';
import { parseClippings } from '../lib/parser';
import { authorLabel } from '../lib/query';
import { navigate } from '../lib/router';
import type { Library, ParseResult } from '../lib/types';

interface Props {
  lib: Library;
  onCommit: (m: MergeResult) => void;
  onReset: () => void;
}

interface Preview {
  fileName: string;
  parsed: ParseResult;
  merge: MergeResult;
}

export function ImportView({ lib, onCommit, onReset }: Props) {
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

  const confirm = () => {
    if (!preview) return;
    onCommit(preview.merge);
    setPreview(null);
    navigate('/');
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

      {preview && <PreviewPanel p={preview} onConfirm={confirm} onCancel={() => setPreview(null)} />}

      <details className="danger">
        <summary>Local data</summary>
        <p className="muted">
          {lib.quotes.length} quotes in {lib.books.length} books, stored in this browser for now.
        </p>
        <button
          className="button secondary"
          onClick={() => {
            if (window.confirm('Delete every quote stored in this browser? This cannot be undone.')) onReset();
          }}
        >
          Clear local library
        </button>
      </details>
    </div>
  );
}

function PreviewPanel({ p, onConfirm, onCancel }: { p: Preview; onConfirm: () => void; onCancel: () => void }) {
  const { merge, parsed } = p;
  const s = parsed.skipped;
  const skippedTotal = s.bookmarks + s.clippingLimit + s.duplicates + s.empty + s.malformed;
  const nothing = !merge.inserts.length && !merge.updates.length;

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
      {merge.newBooks.length > 0 && (
        <>
          <h3>New books</h3>
          <ul className="plain">
            {merge.newBooks.map((b) => (
              <li key={b.id}>
                <em>{b.title}</em> — {authorLabel(b.author)}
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
        <button className="button" onClick={onConfirm} disabled={nothing}>
          {nothing ? 'Nothing to import' : 'Import'}
        </button>
        <button className="button secondary" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}
