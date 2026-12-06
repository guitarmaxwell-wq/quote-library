// Main-thread side of the embedding worker: turns texts into meaning fingerprints.
import type { WorkerResponse } from './worker';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (v: Float32Array[]) => void; reject: (e: Error) => void }>();
const progressListeners = new Set<(fraction: number) => void>();
const fileProgress = new Map<string, { loaded: number; total: number }>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
    const msg = e.data;
    if ('progress' in msg) {
      const { file, loaded, total, status } = msg.progress;
      if (file && total) fileProgress.set(file, { loaded: status === 'progress' ? (loaded ?? 0) : total, total });
      let l = 0;
      let t = 0;
      for (const f of fileProgress.values()) {
        l += f.loaded;
        t += f.total;
      }
      if (t) progressListeners.forEach((cb) => cb(l / t));
      return;
    }
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    if ('error' in msg) p.reject(new Error(msg.error));
    else p.resolve(msg.vectors);
  };
  return worker;
}

export function embedTexts(texts: string[]): Promise<Float32Array[]> {
  if (!texts.length) return Promise.resolve([]);
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, texts });
  });
}

/** Model download progress (0…1), reported only while files are downloading. */
export function onModelProgress(cb: (fraction: number) => void): () => void {
  progressListeners.add(cb);
  return () => progressListeners.delete(cb);
}
