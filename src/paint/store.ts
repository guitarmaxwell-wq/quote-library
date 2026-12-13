import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Note } from '../lib/types';
import { removePhotos } from './images';
import type { Painting } from './paintings';

export type SyncState = 'loading' | 'saved' | 'saving' | 'offline' | 'local';

interface PaintingRow {
  id: string;
  title: string;
  finished_on: string | null;
  medium: string;
  width_in: number | null;
  height_in: number | null;
  image_path: string | null;
  thumb_path: string | null;
  image_w: number | null;
  image_h: number | null;
  notes: Note[];
  step_ids: string[];
  wall_position: number | null;
  created_at: string;
}
const COLUMNS = 'id,title,finished_on,medium,width_in,height_in,image_path,thumb_path,image_w,image_h,notes,step_ids,wall_position,created_at';

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const fromRow = (r: PaintingRow): Painting => ({
  id: r.id,
  title: r.title ?? '',
  finishedOn: r.finished_on,
  medium: r.medium ?? 'Acrylic',
  widthIn: num(r.width_in),
  heightIn: num(r.height_in),
  imagePath: r.image_path,
  thumbPath: r.thumb_path,
  imageW: r.image_w,
  imageH: r.image_h,
  notes: r.notes ?? [],
  stepIds: r.step_ids ?? [],
  wallPosition: r.wall_position,
  createdAt: r.created_at,
});
const toRow = (p: Painting): PaintingRow => ({
  id: p.id,
  title: p.title,
  finished_on: p.finishedOn,
  medium: p.medium,
  width_in: p.widthIn,
  height_in: p.heightIn,
  image_path: p.imagePath,
  thumb_path: p.thumbPath,
  image_w: p.imageW,
  image_h: p.imageH,
  notes: p.notes,
  step_ids: p.stepIds,
  wall_position: p.wallPosition,
  created_at: p.createdAt,
});

/** Without an account (VITE_LOCAL_ONLY, for testing) everything stays in this browser. */
export const LOCAL_KEY = 'paint:v1';
const cacheKey = (userId: string) => `paint:cache:${userId}`;

interface Saved {
  paintings: Painting[];
  /** Step id → the day I marked it done. */
  done: Record<string, string>;
  pending?: { paintings: string[]; deletes: string[]; steps: Record<string, string | null> };
}

function read(key: string): Saved | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

/**
 * Paintings and practice progress: shown from this device's copy straight away, then refreshed
 * from the account. Changes save as they're made; any that can't be saved yet are kept here and
 * sent when the account can be reached.
 */
export function usePaint(userId: string | null) {
  const cloud = supabase && userId ? supabase : null;
  const key = userId ? cacheKey(userId) : LOCAL_KEY;
  const initial = read(key);
  const [paintings, setPaintings] = useState<Painting[]>(initial?.paintings ?? []);
  const [done, setDone] = useState<Record<string, string>>(initial?.done ?? {});
  const [state, setState] = useState<SyncState>(cloud ? 'loading' : 'local');
  const [loaded, setLoaded] = useState(!cloud || !!initial);

  const current = useRef({ paintings, done });
  const pending = useRef({
    paintings: new Set(initial?.pending?.paintings ?? []),
    deletes: new Set(initial?.pending?.deletes ?? []),
    steps: new Map(Object.entries(initial?.pending?.steps ?? {})),
  });

  const remember = useCallback(() => {
    const p = pending.current;
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          ...current.current,
          pending: { paintings: [...p.paintings], deletes: [...p.deletes], steps: Object.fromEntries(p.steps) },
        } satisfies Saved),
      );
    } catch {
      /* full: the account still has it */
    }
  }, [key]);

  const commit = useCallback(
    (next: Partial<{ paintings: Painting[]; done: Record<string, string> }>) => {
      current.current = { ...current.current, ...next };
      if (next.paintings) setPaintings(next.paintings);
      if (next.done) setDone(next.done);
      remember();
    },
    [remember],
  );

  const busy = useRef(false);
  const flush = useCallback(async () => {
    if (!cloud || busy.current) return;
    const p = pending.current;
    if (!p.paintings.size && !p.deletes.size && !p.steps.size) return;
    busy.current = true;
    setState('saving');
    let ok = true;

    const ids = [...p.paintings];
    const rows = current.current.paintings.filter((x) => p.paintings.has(x.id));
    if (rows.length) {
      const { error } = await cloud.from('paintings').upsert(rows.map((r) => ({ ...toRow(r), user_id: userId })));
      if (error) ok = false;
      else for (const id of ids) if (current.current.paintings.find((x) => x.id === id) === rows.find((r) => r.id === id)) p.paintings.delete(id);
    }
    const dels = [...p.deletes];
    if (dels.length) {
      const { error } = await cloud.from('paintings').delete().in('id', dels);
      if (error) ok = false;
      else dels.forEach((id) => p.deletes.delete(id));
    }
    const steps = [...p.steps];
    const add = steps.filter(([, day]) => day);
    const remove = steps.filter(([, day]) => !day).map(([id]) => id);
    if (add.length) {
      const { error } = await cloud
        .from('paint_steps_done')
        .upsert(add.map(([step_id, done_on]) => ({ user_id: userId, step_id, done_on })), { onConflict: 'user_id,step_id' });
      if (error) ok = false;
      else add.forEach(([id, day]) => p.steps.get(id) === day && p.steps.delete(id));
    }
    if (remove.length) {
      const { error } = await cloud.from('paint_steps_done').delete().in('step_id', remove);
      if (error) ok = false;
      else remove.forEach((id) => p.steps.get(id) === null && p.steps.delete(id));
    }

    busy.current = false;
    remember();
    if (!ok) return setState('offline');
    if (p.paintings.size || p.deletes.size || p.steps.size) void flush();
    else setState('saved');
  }, [cloud, userId, remember]);

  const refresh = useCallback(async () => {
    if (!cloud) return;
    const [pr, sr] = await Promise.all([cloud.from('paintings').select(COLUMNS), cloud.from('paint_steps_done').select('step_id,done_on')]);
    if (pr.error || sr.error) return setState('offline');
    const p = pending.current;
    const fromCloud = (pr.data as PaintingRow[]).map(fromRow).filter((x) => !p.deletes.has(x.id));
    // Changes still waiting to save here win over the account's older copy.
    const local = new Map(current.current.paintings.filter((x) => p.paintings.has(x.id)).map((x) => [x.id, x]));
    const merged = [...fromCloud.map((x) => local.get(x.id) ?? x), ...[...local.values()].filter((x) => !fromCloud.some((c) => c.id === x.id))];
    const nextDone: Record<string, string> = Object.fromEntries((sr.data as { step_id: string; done_on: string }[]).map((r) => [r.step_id, r.done_on]));
    for (const [id, day] of p.steps) {
      if (day) nextDone[id] = day;
      else delete nextDone[id];
    }
    commit({ paintings: merged, done: nextDone });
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

  /** Adds or replaces paintings and saves them. */
  const savePaintings = useCallback(
    (changed: Painting[]) => {
      const byId = new Map(changed.map((x) => [x.id, x]));
      const kept = current.current.paintings.map((x) => byId.get(x.id) ?? x);
      const added = changed.filter((x) => !current.current.paintings.some((c) => c.id === x.id));
      commit({ paintings: [...added, ...kept] });
      if (cloud) changed.forEach((x) => pending.current.paintings.add(x.id));
      remember();
      void flush();
    },
    [cloud, commit, flush, remember],
  );

  const updatePainting = useCallback(
    (id: string, patch: Partial<Painting>) => {
      const p = current.current.paintings.find((x) => x.id === id);
      if (p) savePaintings([{ ...p, ...patch }]);
    },
    [savePaintings],
  );

  const deletePainting = useCallback(
    (id: string) => {
      const p = current.current.paintings.find((x) => x.id === id);
      if (!p) return;
      commit({ paintings: current.current.paintings.filter((x) => x.id !== id) });
      if (cloud) {
        pending.current.paintings.delete(id);
        pending.current.deletes.add(id);
        void removePhotos([p.imagePath, p.thumbPath]);
      }
      remember();
      void flush();
    },
    [cloud, commit, flush, remember],
  );

  /** Marks a practice step done on a day, or not done (null). */
  const setStepDone = useCallback(
    (stepId: string, day: string | null) => {
      const next = { ...current.current.done };
      if (day) next[stepId] = day;
      else delete next[stepId];
      commit({ done: next });
      if (cloud) pending.current.steps.set(stepId, day);
      remember();
      void flush();
    },
    [cloud, commit, flush, remember],
  );

  return { paintings, done, state, loaded, savePaintings, updatePainting, deletePainting, setStepDone, retry: flush };
}
