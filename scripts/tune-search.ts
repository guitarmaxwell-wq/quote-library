// Shows how well meaning-based search ranks quotes for some queries, to tune SEARCH_MIN_SCORE.
// Usage: npm run tune-search [-- "query one" "query two" ...]
import { existsSync, readFileSync } from 'node:fs';
import { parseClippings } from '../src/lib/parser';
import { embed } from '../src/lib/embed/model';
import { SEARCH_MIN_SCORE } from '../src/lib/embed/search';
import { cosine } from '../src/lib/embed/vectors';

const queries = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['motherhood', 'mothers', 'faith', 'revenge', 'politics', 'sleep', 'becoming a better person', 'misfortune teaches', 'manners', 'kings', 'dostoevsky', 'xyzzy'];

const quotes = ['fixtures/sample-clippings.txt', 'private/My Clippings.txt']
  .filter((f) => existsSync(f))
  .flatMap((f) => parseClippings(readFileSync(f, 'utf8')).quotes);
const vectors = await embed(quotes.map((q) => q.text));
const qv = await embed(queries);

queries.forEach((query, i) => {
  const ranked = quotes
    .map((q, j) => ({ text: q.text, score: cosine(qv[i], vectors[j]) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
  console.log(`\n"${query}"`);
  for (const r of ranked)
    console.log(`  ${r.score >= SEARCH_MIN_SCORE ? '✓' : ' '} ${r.score.toFixed(2)}  ${r.text.replace(/\s+/g, ' ').slice(0, 90)}`);
});
