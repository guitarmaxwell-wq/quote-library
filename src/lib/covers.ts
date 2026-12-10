// Book covers: the image (Amazon's cover of the edition from notebook imports, otherwise Open
// Library) and a couple of colours taken from it for shelf spines and the small book icons.
import type { Book } from './types';

/** "Anna Karenina (Oprah's Book Club) (Penguin …)" → "Anna Karenina"; drops subtitles too. */
export function searchTitle(title: string): string {
  return title
    .replace(/\([^)]*\)/g, ' ')
    .split(/[:;]/)[0]
    .replace(/\s+/g, ' ')
    .trim();
}

/** Amazon image id from a saved notebook page ("./notebook_files/91ZxYdPZa+L._SY160.jpg"). */
export function amazonCoverFromSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  const file = src.split(/[\\/]/).pop() ?? '';
  const m = file.match(/^([A-Za-z0-9+%_-]{6,})\._[^.]*\.(jpg|jpeg|png)$/i) ?? file.match(/^([A-Za-z0-9+%_-]{6,})\.(jpg|jpeg|png)$/i);
  if (!m) return null;
  return `https://m.media-amazon.com/images/I/${decodeURIComponent(m[1])}._SY400_.jpg`;
}

/** Looks up a cover on Open Library by title and author (no account; only the title and author are sent). */
export async function findOpenLibraryCover(title: string, author: string | null): Promise<string | null> {
  const params = new URLSearchParams({ title: searchTitle(title), limit: '10', fields: 'title,cover_i,author_name' });
  if (author) params.set('author', author.split(' ').slice(-1)[0]); // surname matches more reliably
  const res = await fetch(`https://openlibrary.org/search.json?${params}`);
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const data = (await res.json()) as { docs?: { cover_i?: number }[] };
  const id = data.docs?.find((d) => d.cover_i)?.cover_i;
  return id ? `https://covers.openlibrary.org/b/id/${id}-M.jpg` : null;
}

/** Typical page count of the book across editions, from Open Library (null if unknown). */
export async function findOpenLibraryPages(title: string, author: string | null): Promise<number | null> {
  const params = new URLSearchParams({ title: searchTitle(title), limit: '10', fields: 'number_of_pages_median' });
  if (author) params.set('author', author.split(' ').slice(-1)[0]);
  const res = await fetch(`https://openlibrary.org/search.json?${params}`);
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const data = (await res.json()) as { docs?: { number_of_pages_median?: number }[] };
  return data.docs?.find((d) => d.number_of_pages_median)?.number_of_pages_median ?? null;
}

const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const saturation = ({ r, g, b }: { r: number; g: number; b: number }) => {
  const max = Math.max(r, g, b);
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max;
};
const hueOf = ({ r, g, b }: { r: number; g: number; b: number }) => {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

/**
 * The cover's main colour and a contrasting one (for spine text/bands), from a small sample of
 * its pixels. Null if the image can't be read.
 */
export function coverColors(url: string): Promise<string[] | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      try {
        const w = 24;
        const h = 36;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0, w, h);
        const px = ctx.getImageData(0, 0, w, h).data;
        if (img.naturalWidth < 10) return resolve(null); // Open Library's 1×1 "no cover" image
        // Bucket colours coarsely and count.
        const buckets = new Map<string, { n: number; r: number; g: number; b: number }>();
        for (let i = 0; i < px.length; i += 4) {
          const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
          const key = `${r >> 5},${g >> 5},${b >> 5}`;
          const bk = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
          bk.n++;
          bk.r += r;
          bk.g += g;
          bk.b += b;
          buckets.set(key, bk);
        }
        const total = w * h;
        const colors = [...buckets.values()]
          .sort((a, b) => b.n - a.n)
          .map((bk) => ({ r: bk.r / bk.n, g: bk.g / bk.n, b: bk.b / bk.n, share: bk.n / total }));
        const main = colors[0];
        const dist = (a: typeof main, b: typeof main) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
        // The accent: the cover's colour, if it has one (the lavender flowers on a black-and-white
        // photo). Tinted pixels are grouped by hue, since a soft colour spreads over many shades;
        // the biggest hue group covering at least 2.5% of the cover wins. Otherwise the most common
        // colour that stands apart from the main one.
        const hues = new Map<number, { n: number; r: number; g: number; b: number }>();
        for (let i = 0; i < px.length; i += 4) {
          const p = { r: px[i], g: px[i + 1], b: px[i + 2] };
          if (Math.max(p.r, p.g, p.b) < 40 || saturation(p) < 0.15) continue;
          const bin = Math.round(hueOf(p) / 30) % 12;
          const hb = hues.get(bin) ?? { n: 0, r: 0, g: 0, b: 0 };
          hb.n++;
          hb.r += p.r;
          hb.g += p.g;
          hb.b += p.b;
          hues.set(bin, hb);
        }
        const tint = [...hues.values()].sort((a, b) => b.n - a.n)[0];
        const accentColor = tint && tint.n / total >= 0.025 ? { r: tint.r / tint.n, g: tint.g / tint.n, b: tint.b / tint.n, share: 0 } : null;
        const accent = accentColor && dist(accentColor, main) > 50 ? accentColor : null;
        const second =
          accent ??
          colors.find((c) => dist(c, main) > 90) ??
          (lum(main.r, main.g, main.b) > 128 ? { r: 28, g: 26, b: 23 } : { r: 240, g: 234, b: 220 });
        resolve([hex(main.r, main.g, main.b), hex(second.r, second.g, second.b)]);
      } catch {
        resolve(null); // canvas blocked
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Stand-in colours for a book with no cover yet: steady for the same title. */
export function fallbackColors(book: Pick<Book, 'title'>): string[] {
  const palette = [
    ['#6b2d24', '#e8d9b5'],
    ['#1f3a4d', '#e3d3a4'],
    ['#2f4a2c', '#ead9b0'],
    ['#4a3a63', '#e6d7b8'],
    ['#7a5a1e', '#f1e4c4'],
    ['#3b3b3b', '#d9c79a'],
    ['#5c1f2e', '#efe0c0'],
    ['#24483f', '#e9dcbc'],
  ];
  let h = 0;
  for (const ch of book.title) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return palette[Math.abs(h) % palette.length];
}

export const colorsOf = (book: Book) => (book.coverColors?.length ? book.coverColors : fallbackColors(book));

/** Text colour that reads on a given background. */
export function inkOn(bg: string): string {
  const n = parseInt(bg.slice(1), 16);
  return lum((n >> 16) & 255, (n >> 8) & 255, n & 255) > 140 ? '#1c1a17' : '#f3eee3';
}
