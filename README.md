# TableMatch (working name)

A mobile-first PWA for couples in Belgrade: decide where to eat together, remember where you've been, share a "My Belgrade" guide.

**Current state: front end only.** React + Vite + TypeScript. There is no backend yet. Everything is stored in the browser (localStorage) behind interfaces, and Supabase will replace that layer later without UI changes.

## Setup

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type check + production build (also generates the PWA service worker) |
| `npm run preview` | Serve the production build |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | oxlint |

No environment variables are needed yet. Supabase keys will be added when the backend is connected.

## Project layout

```
src/
  config/brand.ts      Name, colors, enabled sign-in methods. Rename the app here.
  domain/types.ts      Domain model (mirrors the future Supabase tables)
  data/ports.ts        Interfaces the UI depends on (auth, couples, restaurants, events)
  data/local/          localStorage implementations of those interfaces
  data/seed/           restaurants.seed.json (placeholder data) + validated loader
  i18n/                English and Serbian (Latin) strings
  hooks/               Services and session providers
  pages/, components/  UI
```

## Swapping in Supabase later

The UI only imports from `src/data/ports.ts`. To connect the backend, write Supabase implementations of `Services` and pick them in `src/hooks/services.tsx`.

## Replacing the restaurant list

Edit `src/data/seed/restaurants.seed.json` (same fields, `price` 1-3, unique names). It is validated on load, and `npm test` checks it.

## Known limits of the front-end-only build

- Sign-in is a local stand-in; Google/Apple sign-in are disabled until the backend exists.
- A partner on a different device cannot vote yet, because that needs shared storage. The decision session will use a pass-the-phone mode behind the same interface until Supabase is connected.
