import type { Note } from '../lib/types';

/** One day of the journal. `day` is the local date, "2026-12-13". */
export interface JournalDay {
  day: string;
  entries: Note[];
  /** 1 (awful) to 7 (wonderful); null when not set. */
  mood: number | null;
  grateful: string;
  updatedAt: string;
}

/** The library's books, as far as the journal needs them. */
export interface JournalBook {
  id: string;
  title: string;
  author: string | null;
  coverUrl: string | null;
  finishedOn: string[];
  hidden: boolean;
}

export const MOODS = ['Awful', 'Bad', 'Low', 'Okay', 'Good', 'Great', 'Wonderful'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar date of a moment, "2026-12-13". */
export const dayOf = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "2026-12-13" → a Date at local midnight. */
export const dateOf = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && dayOf(dateOf(s)) === s;

export const addDays = (day: string, n: number) => {
  const d = dateOf(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
};

export const emptyDay = (day: string): JournalDay => ({ day, entries: [], mood: null, grateful: '', updatedAt: new Date(0).toISOString() });

export const isEmptyDay = (d: JournalDay) => !d.entries.length && d.mood === null && !d.grateful.trim();

/** Books (shown in the library) finished on each day. */
export function finishedByDay(books: JournalBook[]): Map<string, JournalBook[]> {
  const out = new Map<string, JournalBook[]>();
  for (const b of books) {
    if (b.hidden) continue;
    for (const day of new Set(b.finishedOn)) out.set(day, [...(out.get(day) ?? []), b]);
  }
  return out;
}

/** Every day with something on it, newest first: what I wrote or felt, a book finished, a sitting. */
export function daysWithSomething(
  days: Map<string, JournalDay>,
  finished: Map<string, JournalBook[]>,
  sat: Map<string, number> = new Map(),
): string[] {
  const all = new Set<string>(sat.keys());
  for (const d of days.values()) if (!isEmptyDay(d)) all.add(d.day);
  for (const day of finished.keys()) all.add(day);
  return [...all].sort().reverse();
}

/** How many times each day appears. */
export function countByDay(days: string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of days) out.set(d, (out.get(d) ?? 0) + 1);
  return out;
}

/** The weeks of a month as rows of seven days (Sunday first); null pads the edges. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1);
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array(first.getDay()).fill(null);
  for (let d = 1; d <= count; d++) cells.push(dayOf(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** "Saturday, December 13, 2026" */
export const longDate = (day: string) =>
  dateOf(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

/** The last word of "Fyodor Dostoevsky; Richard Pevear" → "Dostoevsky". */
export const surname = (author: string | null) => (author ?? '').split(';')[0].trim().split(/\s+/).pop() ?? '';
