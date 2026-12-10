// Kindle titles carry publisher filler: "Anna Karenina (Oprah's Book Club) (Penguin Classics
// Deluxe Edition)". Lists show just the title; the book page shows the rest underneath.

/** "Anna Karenina (Oprah's Book Club) (Penguin …)" → "Anna Karenina"; drops subtitles too. */
export function shortTitle(title: string): string {
  const short = title
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .split(/[:;]/)[0]
    .replace(/\s+/g, ' ')
    .trim();
  return short || title.trim();
}

/** What shortTitle leaves out: the subtitle, and the bracketed notes (edition, series, book club). */
export function titleExtras(title: string): { subtitle: string | null; notes: string[] } {
  const notes = [...title.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)]
    .map((m) => (m[1] ?? m[2]).trim())
    .filter(Boolean);
  const rest = title
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cut = rest.search(/[:;]/);
  const subtitle = cut >= 0 ? rest.slice(cut + 1).trim() || null : null;
  return { subtitle, notes };
}
