// Loads the on-device embedding model. Shared by the browser worker and the Node tuning script.
import { pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';
import { MODEL_ID } from './constants';

let loading: Promise<FeatureExtractionPipeline> | null = null;

export function loadModel(onProgress?: (p: unknown) => void): Promise<FeatureExtractionPipeline> {
  loading ??= pipeline('feature-extraction', MODEL_ID, {
    dtype: 'q8',
    progress_callback: onProgress,
  }) as Promise<FeatureExtractionPipeline>;
  return loading;
}

/** One normalized 384-number vector per text. */
export async function embed(texts: string[]): Promise<Float32Array[]> {
  if (!texts.length) return [];
  const model = await loadModel();
  const out = await model(texts, { pooling: 'mean', normalize: true });
  const dim = out.dims[out.dims.length - 1];
  const data = out.data as Float32Array;
  return texts.map((_, i) => data.slice(i * dim, (i + 1) * dim));
}
