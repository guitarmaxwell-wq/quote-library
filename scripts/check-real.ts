// Runs the parser on your real file (private/My Clippings.txt) and prints a summary.
// Usage: npm run check-real [-- path/to/file]
import { readFileSync } from 'node:fs';
import { mergeImport } from '../src/lib/merge';
import { parseClippings } from '../src/lib/parser';

const path = process.argv[2] ?? 'private/My Clippings.txt';
const parsed = parseClippings(readFileSync(path, 'utf8'));
const merge = mergeImport({ books: [], quotes: [] }, parsed);

const titled = parsed.quotes.filter((q) => q.title).length;
const noDate = parsed.quotes.filter((q) => !q.highlightedAt).length;

console.log(`Books:          ${parsed.books.length}`);
console.log(`Quotes:         ${parsed.quotes.length} (${titled} titled, ${parsed.quotes.length - titled} untitled)`);
console.log(`Orphan notes:   ${parsed.orphanNotes.length}`);
console.log(`Undated:        ${noDate}`);
console.log('Skipped:       ', parsed.skipped);
console.log(`Merge into empty library: ${merge.inserts.length} inserts, ${merge.newBooks.length} books`);
console.log('\nBooks:');
for (const b of parsed.books) {
  const n = parsed.quotes.filter((q) => q.bookKey === b.key).length;
  console.log(`  ${b.title} — ${b.author ?? '(no author)'} [${n}]`);
}
const roman = parsed.quotes.filter((q) => q.page && !/^\d+$/.test(q.page));
if (roman.length) console.log(`\nFront-matter pages: ${roman.map((q) => q.page).join(', ')}`);
if (parsed.orphanNotes.length) {
  console.log('\nOrphan notes (first 10):');
  for (const n of parsed.orphanNotes.slice(0, 10))
    console.log(`  [${n.bookKey.split('\n')[0]} @ ${n.locationStart ?? 'p.' + n.page}] ${n.text.slice(0, 80)}`);
}
