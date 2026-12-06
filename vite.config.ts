import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  // Pre-bundle the model library at startup. Otherwise the dev server discovers it the first time
  // the worker loads, then reloads the page and interrupts tagging.
  optimizeDeps: { include: ['@huggingface/transformers'] },
  test: {
    environment: 'node',
  },
});
