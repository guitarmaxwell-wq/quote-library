import { describe, expect, it } from 'vitest';
import { chooseThemes, mentions, phrasesOf, themeKeywords, THEME_MATCH, type Theme } from './tagging';
import { THEMES } from './themes';
import { cosine, decodeVector, encodeVector, pickThemes } from './vectors';

const unit = (v: number[]) => {
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
};

describe('vector storage', () => {
  it('round-trips a normalized vector closely', () => {
    const v = unit(Array.from({ length: 384 }, (_, i) => Math.sin(i * 1.7)));
    const back = decodeVector(encodeVector(v));
    expect(back).toHaveLength(384);
    expect(cosine(v, back)).toBeGreaterThan(0.999);
  });
  it('is compact', () => {
    expect(encodeVector(new Array(384).fill(0.05)).length).toBe(512);
  });
});

describe('pickThemes', () => {
  const themes = [
    { tag: 'a', vector: unit([1, 0, 0]) },
    { tag: 'b', vector: unit([0.9, 0.1, 0]) },
    { tag: 'c', vector: unit([0, 1, 0]) },
  ];
  const opts = { minScore: 0.3, maxGapFromBest: 0.2, maxThemes: 5, phrasePenalty: 0.05 };

  it('keeps themes close to the best one', () => {
    expect(pickThemes(unit([1, 0, 0]), themes, opts).map((t) => t.tag)).toEqual(['a', 'b']);
  });
  it('lets a clause bring in a theme the whole quote misses', () => {
    const tags = pickThemes(unit([1, 0.05, 0]), themes, { ...opts, maxGapFromBest: 1 }, [unit([0, 1, 0])]).map((t) => t.tag);
    expect(tags).toContain('c');
  });
});

describe('phrasesOf', () => {
  it('splits a long quote into clauses', () => {
    const p = phrasesOf(
      'but the heart of a woman is such that, however arid it may become when the winds of prejudice and the demands of etiquette have blown across it, there always remains one corner that is radiant and fertile – the one that God has dedicated to maternal love.',
    );
    expect(p.length).toBeGreaterThanOrEqual(3);
    expect(p.some((x) => x.includes('God has dedicated to maternal love'))).toBe(true);
  });
  it('returns nothing for a single short clause', () => {
    expect(phrasesOf('Very little is needed to make a happy life.')).toEqual([]);
  });
});

describe('theme keywords', () => {
  it('uses the tag and the short items of the description', () => {
    const kw = themeKeywords('monarchy', 'kings, monarchy, royalty, the politeness of a sovereign, sovereigns');
    expect(kw).toContain('king');
    expect(kw).toContain('royalty');
    expect(kw).not.toContain('politeness of a sovereign'); // 4 words: too long to be a keyword
  });
  it('matches whole words and plurals only', () => {
    expect(mentions('The king! I thought him enough of a philosopher', ['king'])).toBe(true);
    expect(mentions('the politeness of kings', ['king'])).toBe(true);
    expect(mentions('he was taking his time', ['king'])).toBe(false);
    expect(mentions('the one that God has dedicated', ['god'])).toBe(true);
  });
  it('every theme has at least one keyword', () => {
    for (const [tag, d] of THEMES) expect(themeKeywords(tag, d).length, tag).toBeGreaterThan(0);
  });
  it('theme tags are unique and well-formed', () => {
    const tags = THEMES.map(([t]) => t);
    expect(new Set(tags).size).toBe(tags.length);
    for (const t of tags) expect(t).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });
});

describe('chooseThemes', () => {
  const themes: Theme[] = [
    { tag: 'love', vector: unit([1, 0, 0]), keywords: ['love'] },
    { tag: 'god', vector: unit([0.3, 1, 0]), keywords: ['god'] },
    { tag: 'sea', vector: unit([0, 0, 1]), keywords: ['sea'] },
  ];
  it('adds a theme the quote names outright when it is loosely related in meaning', () => {
    const tags = chooseThemes('the one that God has dedicated to love', unit([1, 0.1, 0]), [], themes, { ...THEME_MATCH, minScore: 0.9 });
    expect(tags.map((t) => t.tag)).toEqual(['love', 'god']);
  });
  it('ignores a named theme with no meaning overlap', () => {
    const tags = chooseThemes('love by the sea', unit([1, 0, 0]), [], themes, { ...THEME_MATCH, minScore: 0.9 });
    expect(tags.map((t) => t.tag)).toEqual(['love']);
  });
});
