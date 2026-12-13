import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export const BUCKET = 'paintings';

export interface Prepared {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

async function scaled(bitmap: ImageBitmap, longSide: number, quality: number): Promise<Blob> {
  const s = Math.min(1, longSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * s);
  canvas.height = Math.round(bitmap.height * s);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read the photo'))), 'image/jpeg', quality));
}

/** A photo from the camera or library, made into a large copy for its page and a small one for the wall. */
export async function preparePhoto(file: File): Promise<Prepared> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const [full, thumb] = await Promise.all([scaled(bitmap, 2000, 0.86), scaled(bitmap, 640, 0.8)]);
    return { full, thumb, width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

export const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** Stores both copies under <user>/<painting>/ and returns their paths. */
export async function uploadPhoto(userId: string, paintingId: string, photo: Prepared): Promise<{ imagePath: string; thumbPath: string }> {
  if (!supabase) throw new Error('No account');
  const stamp = Date.now();
  const imagePath = `${userId}/${paintingId}/${stamp}-full.jpg`;
  const thumbPath = `${userId}/${paintingId}/${stamp}-thumb.jpg`;
  const store = supabase.storage.from(BUCKET);
  for (const [path, blob] of [
    [imagePath, photo.full],
    [thumbPath, photo.thumb],
  ] as const) {
    const { error } = await store.upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true });
    if (error) throw new Error(`Couldn't upload the photo (${error.message}).`);
  }
  return { imagePath, thumbPath };
}

export async function removePhotos(paths: (string | null)[]) {
  const real = paths.filter((p): p is string => !!p && !p.startsWith('data:'));
  if (supabase && real.length) await supabase.storage.from(BUCKET).remove(real);
}

// ---- Viewing: the photos are private, so each is shown through a link that expires. ----

const LINK_KEY = 'paint:links';
const WEEK = 7 * 24 * 3600;
type Links = Record<string, { url: string; until: number }>;

function readLinks(): Links {
  try {
    return JSON.parse(localStorage.getItem(LINK_KEY) ?? '{}') as Links;
  } catch {
    return {};
  }
}
let links: Links = readLinks();
const listeners = new Set<() => void>();
let asking: Promise<void> | null = null;
const wanted = new Set<string>();

async function fetchLinks() {
  await Promise.resolve();
  const paths = [...wanted];
  wanted.clear();
  if (!supabase || !paths.length) return;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, WEEK);
  const until = Date.now() + (WEEK - 3600) * 1000;
  for (const d of data ?? []) if (d.signedUrl && d.path) links[d.path] = { url: d.signedUrl, until };
  // Forget expired links so the store doesn't grow forever.
  links = Object.fromEntries(Object.entries(links).filter(([, v]) => v.until > Date.now()));
  try {
    localStorage.setItem(LINK_KEY, JSON.stringify(links));
  } catch {
    /* full */
  }
  listeners.forEach((l) => l());
}

/** Gathers every photo asked for in a moment into one request; any asked for meanwhile go next. */
function kick() {
  asking ??= fetchLinks().finally(() => {
    asking = null;
    if (wanted.size) kick();
  });
}

/** A viewable address for a stored photo (or the photo itself, without an account). */
export function usePhoto(path: string | null): string | null {
  const now = () => (!path ? null : path.startsWith('data:') ? path : links[path]?.until > Date.now() ? links[path].url : null);
  const [url, setUrl] = useState(now);
  useEffect(() => {
    const update = () => setUrl(now());
    listeners.add(update);
    update();
    if (path && !path.startsWith('data:') && !(links[path]?.until > Date.now())) {
      wanted.add(path);
      kick();
    }
    return () => void listeners.delete(update);
  }, [path]);
  return url;
}
