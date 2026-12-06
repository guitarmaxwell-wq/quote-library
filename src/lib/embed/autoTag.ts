// Tags quotes with themes and stores their meaning fingerprint, all on the device.
import type { Quote } from '../types';
import { embedTexts } from './client';
import { EMBEDDING_VERSION } from './constants';
import { chooseThemes, phrasesOf, THEME_MATCH, themeKeywords, type Theme } from './tagging';
import { THEMES } from './themes';
import { encodeVector } from './vectors';

/** Changes whenever the model, the theme list or the thresholds change, so quotes are re-tagged. */
export const TAG_VERSION = `${EMBEDDING_VERSION}|${hash(JSON.stringify([THEMES, THEME_MATCH]))}`;

function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export const needsTagging = (q: Quote) => q.tagVersion !== TAG_VERSION;

export interface TagResult {
  id: string;
  autoSubjects: string[];
  embedding: string;
  tagVersion: string;
}

let themesPromise: Promise<Theme[]> | null = null;
function loadThemes(): Promise<Theme[]> {
  themesPromise ??= embedTexts(THEMES.map(([, d]) => d)).then((vectors) =>
    THEMES.map(([tag, d], i) => ({ tag, vector: vectors[i], keywords: themeKeywords(tag, d) })),
  );
  themesPromise.catch(() => (themesPromise = null));
  return themesPromise;
}

const BATCH = 8;

export async function autoTag(
  quotes: Quote[],
  onResults: (results: TagResult[]) => void,
  onProgress: (done: number, total: number) => void,
): Promise<void> {
  onProgress(0, quotes.length);
  const themes = await loadThemes();
  for (let i = 0; i < quotes.length; i += BATCH) {
    const batch = quotes.slice(i, i + BATCH);
    // One worker call per batch: each quote's full text followed by its clauses.
    const texts: string[] = [];
    const layout = batch.map((q) => {
      const phrases = phrasesOf(q.text);
      texts.push(q.text, ...phrases);
      return phrases.length;
    });
    const vectors = await embedTexts(texts);
    let at = 0;
    const results = batch.map((q, j) => {
      const whole = vectors[at];
      const phrases = vectors.slice(at + 1, at + 1 + layout[j]);
      at += 1 + layout[j];
      return {
        id: q.id,
        autoSubjects: chooseThemes(q.text, whole, phrases, themes).map((t) => t.tag),
        embedding: encodeVector(whole),
        tagVersion: TAG_VERSION,
      };
    });
    onResults(results);
    onProgress(Math.min(i + BATCH, quotes.length), quotes.length);
  }
}
