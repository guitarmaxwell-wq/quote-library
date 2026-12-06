/// <reference lib="webworker" />
// Runs the embedding model off the main thread so the app never freezes while it works.
import { embed, loadModel } from './model';

export type WorkerRequest = { id: number; texts: string[] };
export type WorkerResponse =
  | { id: number; vectors: Float32Array[] }
  | { id: number; error: string }
  | { progress: { file?: string; loaded?: number; total?: number; status: string } };

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const { id, texts } = e.data;
  try {
    await loadModel((p) => {
      const ev = p as { status: string; file?: string; loaded?: number; total?: number };
      if (ev.status === 'progress' || ev.status === 'ready' || ev.status === 'done') {
        self.postMessage({ progress: { status: ev.status, file: ev.file, loaded: ev.loaded, total: ev.total } } satisfies WorkerResponse);
      }
    });
    const vectors = await embed(texts);
    self.postMessage({ id, vectors } satisfies WorkerResponse);
  } catch (err) {
    self.postMessage({ id, error: err instanceof Error ? err.message : String(err) } satisfies WorkerResponse);
  }
};
