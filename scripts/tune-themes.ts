// Prints the themes the on-device model picks for each quote, to tune THEMES and the thresholds.
// Usage: npm run tune-themes [-- path/to/My Clippings.txt ...] [--debug "words from one quote"]
import { existsSync, readFileSync } from 'node:fs';
import { parseClippings } from '../src/lib/parser';
import { embed } from '../src/lib/embed/model';
import { chooseThemes, phrasesOf, themeKeywords, THEME_MATCH, type Theme } from '../src/lib/embed/tagging';
import { THEMES } from '../src/lib/embed/themes';
import { pickThemes } from '../src/lib/embed/vectors';

// --debug "words from a quote" prints that quote's top 25 raw theme scores too.
const args = process.argv.slice(2);
const debugAt = args.indexOf('--debug');
const debug = debugAt >= 0 ? args.splice(debugAt, 2)[1]?.toLowerCase() : undefined;
const files = args.length
  ? args
  : ['fixtures/sample-clippings.txt', 'private/My Clippings.txt'].filter((f) => existsSync(f));

const themeVectors = await embed(THEMES.map(([, d]) => d));
const themes: Theme[] = THEMES.map(([tag, d], i) => ({ tag, vector: themeVectors[i], keywords: themeKeywords(tag, d) }));

for (const file of files) {
  const { quotes } = parseClippings(readFileSync(file, 'utf8'));
  const vectors = await embed(quotes.map((q) => q.text));
  const phraseVectors = await Promise.all(quotes.map((q) => embed(phrasesOf(q.text))));
  console.log(`\n=== ${file} (${quotes.length} quotes) ===`);
  quotes.forEach((q, i) => {
    if (debug && !q.text.toLowerCase().includes(debug)) return;
    const picked = chooseThemes(q.text, vectors[i], phraseVectors[i], themes);
    console.log(`\n“${q.text.replace(/\s+/g, ' ').slice(0, 110)}${q.text.length > 110 ? '…' : ''}”`);
    console.log('  ' + picked.map((p) => `${p.tag} ${p.score.toFixed(2)}`).join(' · '));
    if (debug) {
      const raw = pickThemes(vectors[i], themes, { ...THEME_MATCH, minScore: -1, maxGapFromBest: 2, maxThemes: 25 }, phraseVectors[i]);
      console.log(`  phrases: ${JSON.stringify(phrasesOf(q.text))}`);
      console.log('  raw: ' + raw.map((p) => `${p.tag} ${p.score.toFixed(2)}`).join(' · '));
    }
  });
}
