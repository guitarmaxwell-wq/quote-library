import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Sitting, SpiritSettings } from './sittings';

export type SyncState = 'loading' | 'saved' | 'saving' | 'offline' | 'local';

interface SittingRow {
  id: string;
  day: string;
  started_at: string;
  seconds: number;
  planned_minutes: number;
  intention: string;
}
const fromRow = (r: SittingRow): Sitting => ({
  id: r.id,
  day: r.day,
  startedAt: r.started_at,
  seconds: r.seconds,
  plannedMinutes: r.planned_minutes,
  intention: r.intention ?? '',
});
const toRow = (s: Sitting): SittingRow => ({
  id: s.id,
  day: s.day,
  started_at: s.startedAt,
  seconds: s.seconds,
  planned_minutes: s.plannedMinutes,
  intention: s.intention,
});

/** Without an account (VITE_LOCAL_ONLY, for testing) everything stays in this browser. */
export const LOCAL_KEY = 'spirit:v1';
const cacheKey = (userId: string) => `spirit:cache:${userId}`;

interface Saved {
  sittings: Sitting[];
  settings: SpiritSettings;
  /** Changes the account doesn't have yet. */
  pendingIds?: string[];
  settingsPending?: boolean;
}

const DEFAULTS: SpiritSettings = { intention: '', minutes: 10 };

function read(key: string): Saved | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: Saved) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* full or blocked */
  }
}

const newestFirst = (a: Sitting, b: Sitting) => b.startedAt.localeCompare(a.startedAt);

/**
 * Sittings and the intention: shown from this device's copy straight away, then refreshed from
 * the account. New sittings are saved as they finish; any that can't be saved yet are kept here
 * and sent when the account can be reached.
 */
export function useSpirit(userId: string | null) {
  const cloud = supabase && userId ? supabase : null;
  const key = userId ? cacheKey(userId) : LOCAL_KEY;
  const initial = read(key);
  const [sittings, setSittings] = useState<Sitting[]>(initial?.sittings ?? []);
  const [settings, setSettings] = useState<SpiritSettings>({ ...DEFAULTS, ...initial?.settings });
  const [state, setState] = useState<SyncState>(cloud ? 'loading' : 'local');
  const [loaded, setLoaded] = useState(!cloud || !!initial);

  const pendingIds = useRef(new Set(initial?.pendingIds ?? []));
  const settingsPending = useRef(!!initial?.settingsPending);
  const current = useRef({ sittings, settings });
  current.current = { sittings, settings };

  const remember = useCallback(() => {
    write(key, {
      sittings: current.current.sittings,
      settings: current.current.settings,
      pendingIds: [...pendingIds.current],
      settingsPending: settingsPending.current,
    });
  }, [key]);

  const busy = useRef(false);
  const flush = useCallback(async () => {
    if (!cloud || busy.current) return;
    if (!pendingIds.current.size && !settingsPending.current) return;
    busy.current = true;
    setState('saving');
    let ok = true;
    const ids = [...pendingIds.current];
    const rows = current.current.sittings.filter((s) => pendingIds.current.has(s.id));
    if (rows.length) {
      const { error } = await cloud.from('sittings').upsert(rows.map((s) => ({ ...toRow(s), user_id: userId })));
      if (error) ok = false;
      else for (const id of ids) pendingIds.current.delete(id);
    }
    if (settingsPending.current) {
      const sent = current.current.settings;
      const { error } = await cloud
        .from('spirit_settings')
        .upsert({ user_id: userId, intention: sent.intention, minutes: sent.minutes, updated_at: new Date().toISOString() });
      if (error) ok = false;
      else if (current.current.settings === sent) settingsPending.current = false;
    }
    busy.current = false;
    remember();
    if (!ok) return setState('offline');
    if (pendingIds.current.size || settingsPending.current) void flush();
    else setState('saved');
  }, [cloud, userId, remember]);

  const refresh = useCallback(async () => {
    if (!cloud) return;
    const [sit, set] = await Promise.all([
      cloud.from('sittings').select('id,day,started_at,seconds,planned_minutes,intention'),
      cloud.from('spirit_settings').select('intention,minutes').maybeSingle(),
    ]);
    if (sit.error || set.error) return setState('offline');
    const fromCloud = (sit.data as SittingRow[]).map(fromRow);
    const ids = new Set(fromCloud.map((s) => s.id));
    // Sittings still waiting to save here are kept alongside the account's.
    const waiting = current.current.sittings.filter((s) => pendingIds.current.has(s.id) && !ids.has(s.id));
    const next = [...fromCloud, ...waiting].sort(newestFirst);
    setSittings(next);
    current.current.sittings = next;
    if (!settingsPending.current && set.data) {
      const s = { ...DEFAULTS, ...(set.data as SpiritSettings) };
      setSettings(s);
      current.current.settings = s;
    }
    remember();
    setLoaded(true);
    setState('saved');
    void flush();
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

  const addSitting = useCallback(
    (s: Sitting) => {
      if (current.current.sittings.some((x) => x.id === s.id)) return;
      const next = [s, ...current.current.sittings].sort(newestFirst);
      current.current.sittings = next;
      setSittings(next);
      if (cloud) pendingIds.current.add(s.id);
      remember();
      void flush();
    },
    [cloud, flush, remember],
  );

  const saveSettings = useCallback(
    (patch: Partial<SpiritSettings>) => {
      const next = { ...current.current.settings, ...patch };
      current.current.settings = next;
      setSettings(next);
      if (cloud) settingsPending.current = true;
      remember();
      void flush();
    },
    [cloud, flush, remember],
  );

  return { sittings, settings, state, loaded, addSitting, saveSettings, retry: flush };
}
