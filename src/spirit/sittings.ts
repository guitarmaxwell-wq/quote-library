import { dayOf } from '../journal/days';

/** One meditation sitting. `day` is the local date it started. */
export interface Sitting {
  id: string;
  day: string;
  startedAt: string;
  seconds: number;
  plannedMinutes: number;
  /** The intention said before it. */
  intention: string;
}

export interface SpiritSettings {
  intention: string;
  minutes: number;
}

export const LENGTHS = [5, 10, 15, 20, 30, 45, 60];

/** A sitting shorter than this was a false start and isn't kept. */
export const MIN_SECONDS = 60;

/** Where a sitting in progress is kept, so a reload or a killed app picks it back up. */
export interface Running {
  startedAt: number;
  minutes: number;
  intention: string;
}

export const remainingMs = (r: Running, now = Date.now()) => Math.max(0, r.startedAt + r.minutes * 60_000 - now);

/** The sitting to log when it ends at `endedAt` (early or on time), or null for a false start. */
export function finish(r: Running, endedAt: number, id: string = crypto.randomUUID()): Sitting | null {
  const seconds = Math.round(Math.min(endedAt - r.startedAt, r.minutes * 60_000) / 1000);
  if (seconds < MIN_SECONDS) return null;
  const start = new Date(r.startedAt);
  return { id, day: dayOf(start), startedAt: start.toISOString(), seconds, plannedMinutes: r.minutes, intention: r.intention };
}

/** "20:00", "4:05" */
export const clock = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Whole minutes for display, at least 1. */
export const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/** Total minutes sat on each day. */
export function minutesByDay(sittings: { day: string; seconds: number }[]): Map<string, number> {
  const secs = new Map<string, number>();
  for (const s of sittings) secs.set(s.day, (secs.get(s.day) ?? 0) + s.seconds);
  return new Map([...secs].map(([d, s]) => [d, minutesOf(s)]));
}
