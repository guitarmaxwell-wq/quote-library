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
