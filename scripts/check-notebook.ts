// Runs the notebook importer on saved Amazon notebook pages and prints what it found.
// Usage: npm run check-notebook -- "path/to/notebook.htm" [...]
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';
import { parseNotebookHtml } from '../src/lib/notebook';

const parse = (html: string) => {
  const w = new Window();
  return new w.DOMParser().parseFromString(html, 'text/html') as unknown as Document;
};

for (const file of process.argv.slice(2)) {
  const r = parseNotebookHtml(readFileSync(file, 'utf8'), parse);
  console.log(`\n=== ${file}`);
  for (const b of r.books) console.log(`Book:    ${b.title}\nAuthor:  ${b.author ?? '(none)'}`);
  const hl = r.quotes.filter((q) => !q.orphan);
  console.log(`Highlights: ${hl.length} · with notes: ${hl.filter((q) => q.kindleNoteRaw).length} · orphan notes: ${r.orphanNotes.length}`);
  console.log(`Pages: ${hl.filter((q) => q.page).length}/${hl.length} · locations: ${hl.filter((q) => q.locationStart).length}/${hl.length}`);
  console.log('Skipped:', r.skipped);
  for (const w of r.warnings ?? []) console.log(`WARNING: ${w}`);
  for (const q of hl.slice(0, 3)) console.log(`  [loc ${q.locationStart}, p. ${q.page}] ${q.text.slice(0, 90)}`);
}
