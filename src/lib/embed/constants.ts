// Kept separate from model.ts so importing these doesn't pull the model library into the page bundle.

/** Small English sentence-embedding model (~23 MB quantized). Change it and quotes re-embed. */
export const MODEL_ID = 'Xenova/all-MiniLM-L6-v2';
/** Stored with each fingerprint so old ones are redone when the model changes. */
export const EMBEDDING_VERSION = `${MODEL_ID}@q8`;
