import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, type Running, type TrainingSettings, type Workout } from './training';

export type SyncState = 'loading' | 'saved' | 'saving' | 'offline' | 'local';

interface WorkoutRow {
  id: string;
  day: string;
  started_at: string;
  ended_at: string;
  name: string;
  entries: Workout['entries'];
  notes: string;
}
const fromRow = (r: WorkoutRow): Workout => ({
  id: r.id,
  day: r.day,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  name: r.name ?? '',
  entries: r.entries ?? [],
  notes: r.notes ?? '',
});
const toRow = (w: Workout): WorkoutRow => ({
  id: w.id,
  day: w.day,
  started_at: w.startedAt,
  ended_at: w.endedAt,
  name: w.name,
  entries: w.entries,
  notes: w.notes,
});
interface SettingsRow {
  unit: 'lb' | 'kg';
  weekly_goal: number;
  routines: TrainingSettings['routines'];
  exercises: TrainingSettings['exercises'];
  plans: TrainingSettings['plans'];
  rest_seconds: number;
}

/** Without an account (VITE_LOCAL_ONLY, for testing) everything stays in this browser. */
export const LOCAL_KEY = 'train:v1';
const cacheKey = (userId: string) => `train:cache:${userId}`;
/** The workout in progress (this device only). */
export const RUNNING_KEY = 'train:running';

interface Saved {
  workouts: Workout[];
  settings: TrainingSettings;
  pendingIds?: string[];
  deletes?: string[];
  settingsPending?: boolean;
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* full or blocked */
  }
}

const newestFirst = (a: Workout, b: Workout) => b.startedAt.localeCompare(a.startedAt);

/** The workout in progress, kept on this device so a reload or a locked phone doesn't lose it. */
export function useRunning() {
  const [running, setRunningState] = useState<Running | null>(() => read<Running>(RUNNING_KEY));
  const setRunning = useCallback((r: Running | null | ((prev: Running | null) => Running | null)) => {
    setRunningState((prev) => {
      const next = typeof r === 'function' ? r(prev) : r;
      write(RUNNING_KEY, next);
      return next;
    });
  }, []);
  return [running, setRunning] as const;
}

/**
 * Workouts and settings: shown from this device's copy straight away, then refreshed from the
 * account. Changes save as they're made; any that can't be saved yet are kept here and sent when
 * the account can be reached.
 */
export function useTraining(userId: string | null) {
  const cloud = supabase && userId ? supabase : null;
  const key = userId ? cacheKey(userId) : LOCAL_KEY;
  const initial = read<Saved>(key);
  const [workouts, setWorkouts] = useState<Workout[]>(initial?.workouts ?? []);
  const [settings, setSettings] = useState<TrainingSettings>({ ...DEFAULT_SETTINGS, ...initial?.settings });
  const [state, setState] = useState<SyncState>(cloud ? 'loading' : 'local');
  const [loaded, setLoaded] = useState(!cloud || !!initial);

  const pendingIds = useRef(new Set(initial?.pendingIds ?? []));
  const deletes = useRef(new Set(initial?.deletes ?? []));
  const settingsPending = useRef(!!initial?.settingsPending);
  const current = useRef({ workouts, settings });

  const remember = useCallback(() => {
    write(key, {
      ...current.current,
      pendingIds: [...pendingIds.current],
      deletes: [...deletes.current],
      settingsPending: settingsPending.current,
    } satisfies Saved);
  }, [key]);

  const commit = useCallback(
    (next: { workouts?: Workout[]; settings?: TrainingSettings }) => {
      current.current = { ...current.current, ...next };
      if (next.workouts) setWorkouts(next.workouts);
      if (next.settings) setSettings(next.settings);
      remember();
    },
    [remember],
  );

  const busy = useRef(false);
  const flush = useCallback(async () => {
    if (!cloud || busy.current) return;
    if (!pendingIds.current.size && !deletes.current.size && !settingsPending.current) return;
    busy.current = true;
    setState('saving');
    let ok = true;

    const rows = current.current.workouts.filter((w) => pendingIds.current.has(w.id));
    if (rows.length) {
      const { error } = await cloud.from('workouts').upsert(rows.map((w) => ({ ...toRow(w), user_id: userId })));
      if (error) ok = false;
      else for (const w of rows) if (current.current.workouts.find((x) => x.id === w.id) === w) pendingIds.current.delete(w.id);
    }
    const dels = [...deletes.current];
    if (dels.length) {
      const { error } = await cloud.from('workouts').delete().in('id', dels);
      if (error) ok = false;
      else dels.forEach((id) => deletes.current.delete(id));
    }
    if (settingsPending.current) {
      const s = current.current.settings;
      const { error } = await cloud.from('training_settings').upsert({
        user_id: userId,
        unit: s.unit,
        weekly_goal: s.weeklyGoal,
        routines: s.routines,
        exercises: s.exercises,
        plans: s.plans,
        rest_seconds: s.restSeconds,
        updated_at: new Date().toISOString(),
      });
      if (error) ok = false;
      else if (current.current.settings === s) settingsPending.current = false;
    }

    busy.current = false;
    remember();
    if (!ok) return setState('offline');
    if (pendingIds.current.size || deletes.current.size || settingsPending.current) void flush();
    else setState('saved');
  }, [cloud, userId, remember]);

  const refresh = useCallback(async () => {
    if (!cloud) return;
    const [wr, sr] = await Promise.all([
      cloud.from('workouts').select('id,day,started_at,ended_at,name,entries,notes'),
      cloud.from('training_settings').select('unit,weekly_goal,routines,exercises,plans,rest_seconds').maybeSingle(),
    ]);
    if (wr.error || sr.error) return setState('offline');
    const fromCloud = (wr.data as WorkoutRow[]).map(fromRow).filter((w) => !deletes.current.has(w.id));
    // Changes still waiting to save here win over the account's older copy.
    const local = new Map(current.current.workouts.filter((w) => pendingIds.current.has(w.id)).map((w) => [w.id, w]));
    const merged = [...fromCloud.map((w) => local.get(w.id) ?? w), ...[...local.values()].filter((w) => !fromCloud.some((c) => c.id === w.id))].sort(
      newestFirst,
    );
    const next: { workouts: Workout[]; settings?: TrainingSettings } = { workouts: merged };
    if (!settingsPending.current && sr.data) {
      const r = sr.data as SettingsRow;
      next.settings = { unit: r.unit, weeklyGoal: r.weekly_goal, routines: r.routines ?? [], exercises: r.exercises ?? [], plans: r.plans ?? {}, restSeconds: r.rest_seconds ?? 90 };
    }
    commit(next);
    setLoaded(true);
    setState('saved');
    void flush();
  }, [cloud, commit, flush]);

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

  /** Adds a workout, or replaces it if it's already there. */
  const saveWorkout = useCallback(
    (w: Workout) => {
      const rest = current.current.workouts.filter((x) => x.id !== w.id);
      commit({ workouts: [w, ...rest].sort(newestFirst) });
      if (cloud) pendingIds.current.add(w.id);
      remember();
      void flush();
    },
    [cloud, commit, flush, remember],
  );

  const deleteWorkout = useCallback(
    (id: string) => {
      commit({ workouts: current.current.workouts.filter((x) => x.id !== id) });
      if (cloud) {
        pendingIds.current.delete(id);
        deletes.current.add(id);
      }
      remember();
      void flush();
    },
    [cloud, commit, flush, remember],
  );

  const saveSettings = useCallback(
    (patch: Partial<TrainingSettings> | ((s: TrainingSettings) => Partial<TrainingSettings>)) => {
      const s = current.current.settings;
      commit({ settings: { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } });
      if (cloud) settingsPending.current = true;
      remember();
      void flush();
    },
    [cloud, commit, flush, remember],
  );

  return { workouts, settings, state, loaded, saveWorkout, deleteWorkout, saveSettings, retry: flush };
}
