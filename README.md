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

## Shared want-to-try list (Phase 2)

- `/list` is the couple's shared list. Add places by searching the database (diacritic-insensitive), or on the "Link or new place" tab: paste an Instagram or Google Maps link (we only read the URL, never fetch it), type the name, and the place is saved with the link as its source. A place missing from the database can be added by hand; if the name already exists you're offered the existing one.
- Each item has a short note (tap to edit). The owner can remove anything; the partner only what they added.
- The partner gets a personal link (`/p/<token>`) from the Home screen. It opens their view of the same list with no account. The device remembers the link, so a returning partner lands straight on it.
- Link parsing lives in `src/lib/links.ts`; the list screens are in `src/features/list/` and are shared by owner and partner through a `ListScope` context.

## Known limits of the front-end-only build

- Sign-in is a local stand-in; Google/Apple sign-in are disabled until the backend exists.
- The partner link only works in the browser that created it, because tokens and lists live in that browser's localStorage. A partner on another device needs the Supabase backend. The `PartnerAccess` interface in `src/data/ports.ts` is where that swaps in.
- The decision session will use a pass-the-phone mode behind the same interfaces until Supabase is connected.
