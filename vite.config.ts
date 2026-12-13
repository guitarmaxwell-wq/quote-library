import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // One site, several home-screen apps: the Quote Library at /, the Journal at /journal/,
  // Spirit (meditation) at /spirit/, the Gallery (painting) at /paint/, Training at /train/, and a home page linking them all at /home/.
  build: {
    rollupOptions: {
      input: { library: 'index.html', journal: 'journal/index.html', spirit: 'spirit/index.html', paint: 'paint/index.html', train: 'train/index.html', home: 'home/index.html' },
    },
  },
  worker: { format: 'es' },
  // Pre-bundle the model library at startup. Otherwise the dev server discovers it the first time
  // the worker loads, then reloads the page and interrupts tagging.
  optimizeDeps: { include: ['@huggingface/transformers'] },
  test: {
    environment: 'node',
  },
});
