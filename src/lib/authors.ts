// Main author vs translators. Kindle and the Amazon notebook list everyone together
// ("Leo Tolstoy, Richard Pevear, Larissa Volokhonsky"); the first name is the author and the
// rest are translators/editors. Filtering and grouping by author uses the main author only, so
// every Tolstoy book sits under Tolstoy whatever the translation.

const SUFFIX = /^(jr|sr|ii|iii|iv)\.?$/i;

/** "A, B, C" → ["A", "B", "C"], keeping name suffixes attached ("Martin Luther King, Jr."). */
export function splitNames(full: string): string[] {
  const names: string[] = [];
  for (const part of full.split(/\s*,\s*|\s*;\s*/).map((p) => p.trim()).filter(Boolean)) {
    if (SUFFIX.test(part) && names.length) names[names.length - 1] += `, ${part}`;
    else names.push(part);
  }
  return names;
}

export function splitAuthors(full: string | null): { author: string | null; translators: string[] } {
  if (!full) return { author: null, translators: [] };
  const [author, ...translators] = splitNames(full);
  return { author: author ?? null, translators };
}

/** "Richard Pevear and Larissa Volokhonsky" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
