// Quotation of the Day: one quote a day from the whole library, never the same quote again
// within 60 days, and on holidays a quote that fits the day when there is one.
import type { Quote } from './types';

export const NO_REPEAT_DAYS = 60;

export interface Holiday {
  name: string;
  /** Theme tags (see embed/themes.ts) that suit the day. */
  themes: string[];
  /** Words in the quote or its title that suit the day. */
  words: string[];
}

/** "2026-12-09" in local time. */
export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const nthWeekday = (year: number, month: number, weekday: number, n: number) => {
  const first = new Date(year, month, 1).getDay();
  return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
};

/** Western Easter (anonymous Gregorian algorithm). */
function easter(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  return { month: Math.floor((h + l - 7 * m + 114) / 31) - 1, day: ((h + l - 7 * m + 114) % 31) + 1 };
}

export function holidayOn(date: Date): Holiday | null {
  const y = date.getFullYear();
  const mo = date.getMonth();
  const d = date.getDate();
  const is = (m: number, day: number) => mo === m && d === day;
  const e = easter(y);
  if (is(0, 1)) return { name: "New Year's Day", themes: ['change', 'hope', 'time', 'transformation'], words: ['new', 'begin', 'year', 'tomorrow'] };
  if (is(1, 14)) return { name: "Valentine's Day", themes: ['romantic-love', 'love', 'desire', 'marriage'], words: ['love', 'heart', 'beloved', 'kiss'] };
  if (is(e.month, e.day)) return { name: 'Easter', themes: ['faith', 'salvation', 'god', 'hope'], words: ['resurrection', 'risen', 'god', 'faith'] };
  if (is(4, nthWeekday(y, 4, 0, 2))) return { name: "Mother's Day", themes: ['motherhood', 'parents-and-children', 'family'], words: ['mother', 'maternal', 'mama'] };
  if (is(5, nthWeekday(y, 5, 0, 3))) return { name: "Father's Day", themes: ['fatherhood', 'parents-and-children', 'family'], words: ['father', 'paternal', 'papa'] };
  if (is(6, 4)) return { name: 'Independence Day', themes: ['freedom', 'government', 'revolution'], words: ['freedom', 'liberty', 'independence'] };
  if (is(9, 31)) return { name: 'Halloween', themes: ['fear', 'death', 'madness', 'secrets'], words: ['fear', 'death', 'ghost', 'dark'] };
  if (is(10, nthWeekday(y, 10, 4, 4))) return { name: 'Thanksgiving', themes: ['gratitude', 'family', 'food-and-drink', 'kindness'], words: ['grateful', 'gratitude', 'thank', 'family', 'feast'] };
  if (is(11, 24) || is(11, 25)) return { name: is(11, 24) ? 'Christmas Eve' : 'Christmas', themes: ['faith', 'family', 'kindness', 'god', 'gratitude'], words: ['christmas', 'gift', 'god', 'child', 'joy'] };
  if (is(11, 31)) return { name: "New Year's Eve", themes: ['time', 'regret', 'hope', 'change', 'nostalgia'], words: ['year', 'time', 'past', 'remember'] };
  return null;
}

/** A small deterministic random number from the day, so every device picks the same quote. */
function seeded(day: string): () => number {
  let h = 2166136261;
  for (const ch of day) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

/** Whether a quote suits a holiday, by its theme tags or its words. */
export function suits(q: Quote, h: Holiday): boolean {
  const tags = [...(q.autoSubjects ?? []), ...q.subjects];
  if (tags.some((t) => h.themes.includes(t))) return true;
  const text = `${q.title ?? ''} ${q.text}`.toLowerCase();
  return h.words.some((w) => new RegExp(`\\b${w}`, 'i').test(text));
}

/**
 * Today's quote. `history` is what was shown on earlier days. Quotes shown in the last 60 days
 * aren't eligible (if every quote was, the one shown longest ago is used). On a holiday, quotes
 * that suit it are preferred.
 */
export function pickDailyQuote(
  quotes: Quote[],
  history: { day: string; quoteId: string }[],
  day: string,
  holiday: Holiday | null,
): Quote | null {
  if (!quotes.length) return null;
  const lastShown = new Map<string, string>();
  for (const h of history) if (h.day < day && (lastShown.get(h.quoteId) ?? '') < h.day) lastShown.set(h.quoteId, h.day);

  let eligible = quotes.filter((q) => {
    const last = lastShown.get(q.id);
    return !last || daysBetween(last, day) >= NO_REPEAT_DAYS;
  });
  if (!eligible.length) {
    // Small library: everything was shown recently. Use what was shown longest ago.
    const oldest = Math.min(...quotes.map((q) => Date.parse(lastShown.get(q.id) ?? '1970-01-01')));
    eligible = quotes.filter((q) => Date.parse(lastShown.get(q.id) ?? '1970-01-01') === oldest);
  }
  if (holiday) {
    const fitting = eligible.filter((q) => suits(q, holiday));
    if (fitting.length) eligible = fitting;
  }
  const sorted = [...eligible].sort((a, b) => a.id.localeCompare(b.id)); // stable order for the seed
  return sorted[Math.floor(seeded(day)() * sorted.length)];
}
