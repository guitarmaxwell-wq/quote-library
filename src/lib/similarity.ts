export function normalizeText(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Loose "same passage" check for highlights without locations:
 * equal after normalization, one contains the other, or ≥80% word overlap.
 */
export function textsSimilar(a: string, b: string): boolean {
  const x = normalizeText(a);
  const y = normalizeText(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  if (short.length >= 20 && long.includes(short)) return true;
  const wa = new Set(x.split(' '));
  const wb = new Set(y.split(' '));
  let inter = 0;
  for (const w of wa) if (wb.has(w)) inter++;
  return inter / (wa.size + wb.size - inter) >= 0.8;
}

/** One passage holds all of the other (at least a short sentence of it): a highlight redone longer. */
export function oneContainsOther(a: string, b: string): boolean {
  const x = normalizeText(a);
  const y = normalizeText(b);
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.length >= 20 && long.includes(short);
}

export interface Locatable {
  text: string;
  page: string | null;
  locationStart: number | null;
  locationEnd: number | null;
}

export function rangesOverlap(a: Locatable, b: Locatable): boolean {
  if (a.locationStart == null || b.locationStart == null) return false;
  const aEnd = a.locationEnd ?? a.locationStart;
  const bEnd = b.locationEnd ?? b.locationStart;
  return a.locationStart <= bEnd && b.locationStart <= aEnd;
}

/**
 * Are these two highlights (assumed to be in the same book) versions of the same passage?
 * Both have locations → overlapping ranges, or one text holding the other. Otherwise → same page (if both known) and similar text.
 */
export function sameHighlight(a: Locatable, b: Locatable): boolean {
  if (a.locationStart != null && b.locationStart != null) return rangesOverlap(a, b) || oneContainsOther(a.text, b.text);
  if (a.page != null && b.page != null && a.page !== b.page) return false;
  return textsSimilar(a.text, b.text);
}

/** Milliseconds for sorting; unknown dates sort as oldest. */
export function dateValue(iso: string | null): number {
  if (!iso) return -Infinity;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? -Infinity : t;
}
