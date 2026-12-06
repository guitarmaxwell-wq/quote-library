# Quote Library

A personal, searchable library of Kindle highlights, built from `My Clippings.txt`. See the spec for the full plan.

## Status

- [x] 1. Parser + tests (`src/lib/parser.ts`)
- [x] 2. Merge logic + tests (`src/lib/merge.ts`)
- [x] 3. Local UI: library, search, filters, detail/edit, browse, import preview. Data is kept in this browser's localStorage for now.
- [ ] 4. Supabase
- [ ] 5. Deploy + PWA
- [ ] 6. Nice-to-haves

## Commands

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # parser + merge tests
npm run check-real   # summarize private/My Clippings.txt
```

Your real `My Clippings.txt` goes in `private/` (git-ignored).

## Themes and meaning search (free, on-device)

A small AI model (all-MiniLM-L6-v2, about 23 MB, downloaded once from Hugging Face and then
cached by the browser) runs inside the app. Quotes never leave the device.

- After each import, every quote gets a "meaning fingerprint" (embedding) and is matched against
  the theme list in `src/lib/embed/themes.ts`; the closest themes become its hidden subject tags.
- Search also matches by meaning: searching "motherhood" finds a quote about maternal love.

`npm run tune-themes` prints the themes chosen for the sample file and your private file, to
tune the theme list or the matching thresholds.
