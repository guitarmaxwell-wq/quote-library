import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Note } from '../lib/types';
import { isEmptyDay, type JournalBook, type JournalDay } from './days';

export type SyncState = 'loading' | 'saved' | 'saving' | 'offline' | 'local';

interface DayRow {
  day: string;
  entries: Note[];
  mood: number | null;
  grateful: string;
  updated_at: string;
}
interface BookRow {
  id: string;
  title: string;
  author: string | null;
  cover_url: string | null;
  finished_on: string[] | null;
  hidden: boolean;
}

const fromDayRow = (r: DayRow): JournalDay => ({
  day: r.day,
  entries: r.entries ?? [],
  mood: r.mood ?? null,
  grateful: r.grateful ?? '',
  updatedAt: r.updated_at,
});
const toDayRow = (d: JournalDay): DayRow => ({ day: d.day, entries: d.entries, mood: d.mood, grateful: d.grateful, updated_at: d.updatedAt });
const fromBookRow = (r: BookRow): JournalBook => ({
  id: r.id,
  title: r.title,
  author: r.author,
  coverUrl: r.cover_url,
  finishedOn: r.finished_on ?? [],
  hidden: r.hidden,
});

// Without an account (VITE_LOCAL_ONLY, for testing) everything stays in this browser, and the
// books come from the local library.
const LOCAL_KEY = 'journal:v1';
const LOCAL_LIBRARY_KEY = 'quote-library:v1';
const cacheKey = (userId: string) => `journal:cache:${userId}`;

/** A meditation sitting from Spirit, as far as the journal needs it. */
export interface DaySitting {
  day: string;
  seconds: number;
}

/** When a workout was, enough to count its minutes. */
export interface DayWorkout {
  day: string;
  startedAt: string;
  endedAt: string;
}

interface Saved {
  days: JournalDay[];
  books: JournalBook[];
  sittings?: DaySitting[];
  /** Days paintings were finished in the Gallery (one entry per painting). */
  paintedOn?: string[];
  /** Workouts from the Training log. */
  trained?: DayWorkout[];
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* full or blocked: the account still has it */
  }
}

function localBooks(): JournalBook[] {
  const lib = readJson<{ books?: { id: string; title: string; author: string | null; coverUrl: string | null; finishedOn?: string[]; hidden?: boolean }[] }>(LOCAL_LIBRARY_KEY);
  return (lib?.books ?? []).map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    coverUrl: b.coverUrl,
    finishedOn: b.finishedOn ?? [],
    hidden: !!b.hidden,
  }));
}

function localSittings(): DaySitting[] {
  return (readJson<{ sittings?: DaySitting[] }>('spirit:v1')?.sittings ?? []).map((s) => ({ day: s.day, seconds: s.seconds }));
}

function localPaintedOn(): string[] {
  return (readJson<{ paintings?: { finishedOn: string | null }[] }>('paint:v1')?.paintings ?? []).flatMap((p) => (p.finishedOn ? [p.finishedOn] : []));
}

function localTrained(): DayWorkout[] {
  return (readJson<{ workouts?: DayWorkout[] }>('train:v1')?.workouts ?? []).map((w) => ({ day: w.day, startedAt: w.startedAt, endedAt: w.endedAt }));
}

const toMap = (days: JournalDay[]) => new Map(days.map((d) => [d.day, d]));

/**
 * The journal: days are shown from this device's copy straight away, then refreshed from the
 * account (and again whenever the app comes back to the front, to pick up other devices).
 * Each change is saved to the account as it's made; a day that fails to save is retried.
 */
export function useJournal(userId: string | null) {
  const cloud = supabase && userId ? supabase : null;
  const key = userId ? cacheKey(userId) : LOCAL_KEY;
  const [days, setDays] = useState<Map<string, JournalDay>>(() => toMap(readJson<Saved>(key)?.days ?? []));
  const [books, setBooks] = useState<JournalBook[]>(() => (cloud ? (readJson<Saved>(key)?.books ?? []) : localBooks()));
  const [sittings, setSittings] = useState<DaySitting[]>(() => (cloud ? (readJson<Saved>(key)?.sittings ?? []) : localSittings()));
  const [paintedOn, setPaintedOn] = useState<string[]>(() => (cloud ? (readJson<Saved>(key)?.paintedOn ?? []) : localPaintedOn()));
  const [trained, setTrained] = useState<DayWorkout[]>(() => (cloud ? (readJson<Saved>(key)?.trained ?? []) : localTrained()));
  const [state, setState] = useState<SyncState>(cloud ? 'loading' : 'local');
  const [loaded, setLoaded] = useState(!cloud || !!readJson<Saved>(key));
  /** Days changed here that the account doesn't have yet. */
  const pending = useRef(new Map<string, JournalDay>());
  const daysRef = useRef(days);
  daysRef.current = days;

  const remember = useCallback(
    (nextDays: Map<string, JournalDay>, nextBooks?: JournalBook[], nextSittings?: DaySitting[], nextPainted?: string[], nextTrained?: DayWorkout[]) => {
      const saved = readJson<Saved>(key);
      writeJson(key, {
        days: [...nextDays.values()],
        books: nextBooks ?? saved?.books ?? [],
        sittings: nextSittings ?? saved?.sittings ?? [],
        paintedOn: nextPainted ?? saved?.paintedOn ?? [],
        trained: nextTrained ?? saved?.trained ?? [],
      });
    },
    [key],
  );

  /** One save at a time, so an older copy of a day can never land after a newer one. */
  const saving = useRef(false);
  const flush = useCallback(async () => {
    if (!cloud || saving.current || !pending.current.size) return;
    saving.current = true;
    setState('saving');
    const batch = [...pending.current.values()];
    const { error } = await cloud.from('journal_days').upsert(batch.map((d) => ({ ...toDayRow(d), user_id: userId })), { onConflict: 'user_id,day' });
    saving.current = false;
    if (error) {
      setState('offline');
      return;
    }
    // Keep anything changed again while this was saving.
    for (const d of batch) if (pending.current.get(d.day) === d) pending.current.delete(d.day);
    if (pending.current.size) void flush();
    else setState('saved');
  }, [cloud, userId]);

  const refresh = useCallback(async () => {
    if (!cloud) return;
    const [dayRes, bookRes, sitRes, paintRes, trainRes] = await Promise.all([
      cloud.from('journal_days').select('day,entries,mood,grateful,updated_at'),
      cloud.from('books').select('id,title,author,cover_url,finished_on,hidden'),
      cloud.from('sittings').select('day,seconds'),
      cloud.from('paintings').select('finished_on').not('finished_on', 'is', null),
      cloud.from('workouts').select('day,started_at,ended_at'),
    ]);
    if (dayRes.error || bookRes.error) {
      setState('offline');
      return;
    }
    const next = toMap((dayRes.data as DayRow[]).map(fromDayRow));
    // Days still waiting to save here win over the account's older copy.
    for (const d of pending.current.values()) next.set(d.day, d);
    const nextBooks = (bookRes.data as BookRow[]).map(fromBookRow);
    setDays(next);
    setBooks(nextBooks);
    // Sittings are a nicety: if they can't be fetched, keep the last copy rather than fail.
    const nextSittings = sitRes.error ? undefined : (sitRes.data as DaySitting[]);
    if (nextSittings) setSittings(nextSittings);
    const nextPainted = paintRes.error ? undefined : (paintRes.data as { finished_on: string }[]).map((r) => r.finished_on);
    if (nextPainted) setPaintedOn(nextPainted);
    const nextTrained = trainRes.error
      ? undefined
      : (trainRes.data as { day: string; started_at: string; ended_at: string }[]).map((r) => ({ day: r.day, startedAt: r.started_at, endedAt: r.ended_at }));
    if (nextTrained) setTrained(nextTrained);
    remember(next, nextBooks, nextSittings, nextPainted, nextTrained);
    setLoaded(true);
    setState(pending.current.size ? 'saving' : 'saved');
    if (pending.current.size) void flush();
  }, [cloud, flush, remember]);

  useEffect(() => {
    if (!cloud) return;
    void refresh();
    const onFront = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const onOnline = () => void flush();
    document.addEventListener('visibilitychange', onFront);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onFront);
      window.removeEventListener('online', onOnline);
    };
  }, [cloud, refresh, flush]);

  /** Replaces one day with a changed copy and saves it. */
  const saveDay = useCallback(
    (d: JournalDay) => {
      const day = { ...d, updatedAt: new Date().toISOString() };
      const next = new Map(daysRef.current);
      if (isEmptyDay(day) && !daysRef.current.has(day.day)) return;
      next.set(day.day, day);
      daysRef.current = next;
      setDays(next);
      remember(next);
      if (!cloud) return;
      pending.current.set(day.day, day);
      void flush();
    },
    [cloud, flush, remember],
  );

  return { days, books, sittings, paintedOn, trained, state, loaded, saveDay, retry: flush };
}
