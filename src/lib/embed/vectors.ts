// Pure vector helpers: comparing meaning fingerprints (embeddings) and storing them compactly.

/** Embeddings are normalized, so the dot product is the cosine similarity (−1…1). */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/**
 * Stores a normalized vector as int8 in base64 (384 dims → 512 chars instead of ~3 KB of JSON),
 * so a large library still fits in browser storage. The precision loss doesn't change rankings.
 */
export function encodeVector(v: ArrayLike<number>): string {
  const bytes = new Uint8Array(v.length);
  for (let i = 0; i < v.length; i++) {
    const q = Math.max(-127, Math.min(127, Math.round(v[i] * 127)));
    bytes[i] = q & 0xff;
  }
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function decodeVector(s: string): Float32Array {
  const bin = atob(s);
  const out = new Float32Array(bin.length);
  let norm = 0;
  for (let i = 0; i < bin.length; i++) {
    const byte = bin.charCodeAt(i);
    out[i] = (byte > 127 ? byte - 256 : byte) / 127;
    norm += out[i] * out[i];
  }
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < out.length; i++) out[i] /= norm;
  return out;
}

export interface ThemeMatchOptions {
  /** Every chosen theme must score at least this. */
  minScore: number;
  /** …and be within this distance of the best theme for the quote. */
  maxGapFromBest: number;
  maxThemes: number;
  /** Subtracted from phrase-level scores. */
  phrasePenalty: number;
}

/**
 * Picks the themes whose descriptions are closest in meaning to the quote.
 * `phrases` are vectors for parts of the quote, so a theme carried by one clause
 * ("the demands of etiquette") is found even when the whole quote is about something else.
 * Phrase matches count slightly less than whole-quote matches.
 */
export function pickThemes(
  quote: ArrayLike<number>,
  themes: { tag: string; vector: ArrayLike<number> }[],
  opts: ThemeMatchOptions,
  phrases: ArrayLike<number>[] = [],
): { tag: string; score: number }[] {
  const scoreOf = (v: ArrayLike<number>) => {
    let s = cosine(quote, v);
    for (const p of phrases) s = Math.max(s, cosine(p, v) - opts.phrasePenalty);
    return s;
  };
  const scored = themes.map((t) => ({ tag: t.tag, score: scoreOf(t.vector) })).sort((a, b) => b.score - a.score);
  const best = scored[0]?.score ?? 0;
  return scored
    .filter((s) => s.score >= opts.minScore && s.score >= best - opts.maxGapFromBest)
    .slice(0, opts.maxThemes);
}
