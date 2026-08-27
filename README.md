# Authors:
Jonathan Elliott
Sean Park
# Drift

Material Design 3 file explorer for the Cursor hackathon. Boring format, rebuilt around two real workflows: **natural-language search** and **quick actions**.

## Run

```bash
npm install
npm run dev
```

Tests: `npm test` · production build: `npm run build`

## What it does

- Browse folders, grid/list views, file preview (side panel on desktop/landscape, bottom sheet on portrait).
- **Smart search** parses queries like `PDFs I edited last week about taxes` by type, date range, and topic/content — not just filenames — and shows why each hit matched.
- **Quick actions** (`⌘K` / `Ctrl+K` on desktop, overflow / sheet on mobile): compress, share, rename, move, delete.

Design tokens follow `design-package/README.md` (oklch palette, Roboto, MD3 shape scale). Layouts adapt from the `source/mobile/` patterns: bottom nav becomes a side rail in landscape; preview sheet becomes a side panel.
