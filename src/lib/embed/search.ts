import type { Quote } from '../types';
import { cosine, decodeVector } from './vectors';

/** Quotes scoring at least this against the query count as "related by meaning". Tuned with `npm run tune-search`. */
export const SEARCH_MIN_SCORE = 0.35;
export const MAX_RELATED = 20;

const cache = new Map<string, Float32Array>();
function vectorOf(q: Quote): Float32Array | null {
  if (!q.embedding) return null;
  let v = cache.get(q.embedding);
  if (!v) {
    v = decodeVector(q.embedding);
    cache.set(q.embedding, v);
  }
  return v;
}

/** Quotes related in meaning to the query vector, best first, excluding `skip` (already shown). */
export function relatedByMeaning(query: Float32Array, quotes: Quote[], skip: ReadonlySet<string>): Quote[] {
  const scored: { q: Quote; score: number }[] = [];
  for (const q of quotes) {
    if (skip.has(q.id)) continue;
    const v = vectorOf(q);
    if (!v) continue;
    const score = cosine(query, v);
    if (score >= SEARCH_MIN_SCORE) scored.push({ q, score });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RELATED)
    .map((s) => s.q);
}

/** The quotes closest in meaning to `quote`, best first (no minimum score), excluding `skip`. */
export function closestQuotes(quote: Quote, quotes: Quote[], skip: ReadonlySet<string>, n = 5): Quote[] {
  const v = vectorOf(quote);
  if (!v) return [];
  const scored: { q: Quote; score: number }[] = [];
  for (const q of quotes) {
    if (q.id === quote.id || skip.has(q.id)) continue;
    const w = vectorOf(q);
    if (w) scored.push({ q, score: cosine(v, w) });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((s) => s.q);
}
