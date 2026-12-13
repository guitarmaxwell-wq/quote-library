import type { Note } from '../lib/types';

/** One of my paintings. */
export interface Painting {
  id: string;
  title: string;
  /** The day I finished it; null while it's still in progress. */
  finishedOn: string | null;
  medium: string;
  /** Real size in inches. */
  widthIn: number | null;
  heightIn: number | null;
  /** Where its photos are stored (or, without an account, the photos themselves as data URLs). */
  imagePath: string | null;
  thumbPath: string | null;
  /** Photo size in pixels. */
  imageW: number | null;
  imageH: number | null;
  notes: Note[];
  /** Practice-tree steps it worked on. */
  stepIds: string[];
  /** Where I've hung it on the wall; null for new ones (hung at the start). */
  wallPosition: number | null;
  createdAt: string;
}

/** Wall order: ones I've placed by position, newer unplaced ones first. */
export function wallOrder(paintings: Painting[]): Painting[] {
  const placed = paintings.filter((p) => p.wallPosition !== null).sort((a, b) => a.wallPosition! - b.wallPosition!);
  const fresh = paintings
    .filter((p) => p.wallPosition === null)
    .sort((a, b) => (b.finishedOn ?? b.createdAt).localeCompare(a.finishedOn ?? a.createdAt));
  return [...fresh, ...placed];
}

/** Position changes needed to save a wall order: only paintings whose position differs. */
export function wallChanges(paintings: Painting[], ids: string[]): { id: string; wallPosition: number }[] {
  const byId = new Map(paintings.map((p) => [p.id, p]));
  return ids.flatMap((id, i) => (byId.get(id) && byId.get(id)!.wallPosition !== i ? [{ id, wallPosition: i }] : []));
}

/**
 * Size on the wall in pixels: in proportion to its real size, so a big canvas hangs big. Without a
 * size, the photo's shape at 12 inches on the long side.
 */
export function hangSize(p: Painting, pxPerInch: number): { w: number; h: number } {
  let wIn = p.widthIn;
  let hIn = p.heightIn;
  if (!wIn || !hIn) {
    const ratio = p.imageW && p.imageH ? p.imageW / p.imageH : 4 / 5;
    [wIn, hIn] = ratio >= 1 ? [12, 12 / ratio] : [12 * ratio, 12];
  }
  // Very small pieces still need to be seen.
  const scale = Math.max(pxPerInch, 52 / Math.min(wIn, hIn));
  return { w: Math.round(wIn * scale), h: Math.round(hIn * scale) };
}

/** Pixels per inch for a wall this wide: busier on a phone, roomier on a computer. */
export const wallScale = (wallWidth: number) => Math.max(6, Math.min(11, wallWidth / 62));

export const FRAMES = ['gilt', 'walnut', 'black', 'white', 'oak'] as const;

/** A frame for each painting, the same every time. */
export function frameOf(id: string): (typeof FRAMES)[number] {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return FRAMES[Math.abs(h) % FRAMES.length];
}

/** "16 × 20 in" */
export const sizeLabel = (p: Painting) => (p.widthIn && p.heightIn ? `${trim(p.widthIn)} × ${trim(p.heightIn)} in` : null);
const trim = (n: number) => String(Math.round(n * 100) / 100);

/** Paintings finished on each day. */
export function finishedByDay(paintings: { finishedOn: string | null }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of paintings) if (p.finishedOn) out.set(p.finishedOn, (out.get(p.finishedOn) ?? 0) + 1);
  return out;
}
