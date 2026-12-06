import { cosine, pickThemes, type ThemeMatchOptions } from './vectors';

/** Tuned with `npm run tune-themes` on real highlights. */
export const THEME_MATCH: ThemeMatchOptions & { keywordMinScore: number } = {
  minScore: 0.3,
  maxGapFromBest: 0.12,
  maxThemes: 12,
  phrasePenalty: 0.04,
  /** A theme named outright in the quote still needs at least this much meaning overlap. */
  keywordMinScore: 0.2,
};

export interface Theme {
  tag: string;
  vector: ArrayLike<number>;
  /** Words and short phrases from the description that name the theme outright. */
  keywords: string[];
}

const MIN_PHRASE_WORDS = 4;
const MAX_PHRASES = 12;

/**
 * Splits a quote into clauses for phrase-level theme matching. Tiny fragments are joined to the
 * next one; a quote that is already a single short clause yields no phrases.
 */
export function phrasesOf(text: string): string[] {
  const parts = text
    .split(/[.;:!?—–()\n]|,\s+(?:and|but|or|which|who|where|when|the one)\b|,\s+/i)
    .map((p) => p.replace(/[‘’“”"']/g, '').trim())
    .filter(Boolean);
  const out: string[] = [];
  let pending = '';
  for (const p of parts) {
    pending = pending ? `${pending} ${p}` : p;
    if (pending.split(/\s+/).length >= MIN_PHRASE_WORDS) {
      out.push(pending);
      pending = '';
    }
  }
  if (pending && out.length) out[out.length - 1] += ` ${pending}`;
  if (out.length <= 1) return [];
  return out.slice(0, MAX_PHRASES);
}

const normalize = (s: string) =>
  ` ${s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

/** Crude singular: "kings" → "king", "wishes" → "wish". Good enough for matching theme words. */
const singular = (w: string) => (w.length > 4 && w.endsWith('es') && /(s|x|z|ch|sh)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

/** Keywords for a theme: its tag plus the short (1-3 word) items of its description. */
export function themeKeywords(tag: string, description: string): string[] {
  const items = [tag.replace(/-/g, ' '), ...description.split(',')]
    .map((s) => normalize(s).trim().replace(/^(the|a|an) /, ''))
    .filter((s) => s.length >= 3 && s.split(' ').length <= 3);
  return [...new Set(items.map((s) => s.split(' ').map(singular).join(' ')))];
}

/** Which of these keywords appear in the text (whole words, ignoring plurals). */
export function mentions(text: string, keywords: string[]): boolean {
  const words = normalize(text).trim().split(' ').map(singular).join(' ');
  const padded = ` ${words} `;
  return keywords.some((k) => padded.includes(` ${k} `));
}

/**
 * Chooses a quote's themes: those closest in meaning (whole quote or one of its clauses), plus
 * any theme the quote names outright that is at least loosely related in meaning.
 */
export function chooseThemes(
  text: string,
  quote: ArrayLike<number>,
  phrases: ArrayLike<number>[],
  themes: Theme[],
  opts = THEME_MATCH,
): { tag: string; score: number }[] {
  const byMeaning = pickThemes(quote, themes, opts, phrases);
  const chosen = new Map(byMeaning.map((t) => [t.tag, t.score]));
  for (const t of themes) {
    if (chosen.has(t.tag) || !mentions(text, t.keywords)) continue;
    let score = cosine(quote, t.vector);
    for (const p of phrases) score = Math.max(score, cosine(p, t.vector) - opts.phrasePenalty);
    if (score >= opts.keywordMinScore) chosen.set(t.tag, score);
  }
  return [...chosen.entries()]
    .map(([tag, score]) => ({ tag, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.maxThemes);
}
