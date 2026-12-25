# GATE CSE CBT Examination Simulator

Standalone local Computer-Based Test (CBT) simulator for GATE CSE (2021–2026) using React, Vite, Tailwind CSS, KaTeX, and `localStorage`.

## Data Privacy & Local Access
Restricted question text, options, answer keys, and diagrams are **never** bundled into the build or committed to Git. During local dev/preview, Vite serves only `/local-data/manifest.json`, `/local-data/papers/*`, and `/local-data/diagrams/*` from:

```
C:/Users/91739/OneDrive/Documents/GATE-EXAM-DATA
```

Override this directory via the `GATE_DATA_DIR` environment variable if needed.

## Commands
- `npm install`
- `npm run dev` — Start local development server
- `npm run build` — Build application shell without restricted question content
- `npm run preview` — Preview built shell with local data middleware
