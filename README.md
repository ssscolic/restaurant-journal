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

## Decision session, "Secret 3" (Phase 3)

`/decide` sets the filters (mood, budget, area, cuisine, distance), then both people secretly pick up to 3 of 12 offered places. Only the overlap is revealed. The partner can vote from their personal link (`/p/<token>/decide`, which also shows a banner when a session is open) or on the same phone via "hand over the phone".

The rules (tunable in `src/config/decision.ts`):

- **Candidates:** the couple's want-to-try places rank first, then the curated list; filters always apply. Fewer than 3 matches blocks starting.
- **Picks:** 1 to 3, in tap order (first pick counts most), locked once submitted.
- **Reveal:** places both picked, best combined rank first. One tap confirms. A tie at the top offers a random draw.
- **No overlap:** the owner's picks are offered and the partner chooses one (`fallbackProposer` per session, owner by default).
- **Veto:** one per person per Monday-to-Sunday week (Belgrade time), across sessions. It strikes a matched place (or a fallback proposal). If nothing matched is left it falls back; if nothing is left to choose the session ends without a decision.
- **Expiry:** an unfinished session closes after 12 hours. Starting a new session cancels an open one.
- **Privacy:** the repository returns a per-person `SessionView` that never contains the other person's picks, only the overlap or the proposer's picks. The Supabase version must enforce the same on the server.

Code: the rules are pure functions in `src/lib/decision/` (`engine.ts`, `candidates.ts`, `week.ts`) with no storage or UI. `src/data/local/sessions.ts` applies them and records analytics events (`session_started`, `partner_joined`, `overlap_found`, `session_decided`). Screens are in `src/features/decide/`.

## Check-in and budget (Phase 4)

- **The morning after:** once a session is decided, the Home screen (and the partner's list page) shows "How was X?" from 06:00 Belgrade time the next day. Tap Yes / For the right occasion / No and the answer is saved right away. Dish notes ("get the lamb neck, skip dessert"), occasion tags and the approximate amount spent are optional and come after. "We didn't go" stops the prompt without counting as a visit. Unanswered meals stop being asked about after 14 days.
- **What an answer does:** places they'd go back to rank higher in future sessions, "something new" skips anywhere they've been, and a "No" place is never offered again (change the answer in the log to undo it). A place they've visited comes off the want-to-try list.
- **The log:** `/log` ("Where we've been") lists meals and lets you edit any answer. Occasion tags are what the shareable guide will be grouped by in Phase 5.
- **Budget:** set an optional monthly eating-out budget in Settings. Home shows a running total from check-in amounts, counted by the date of the meal, and the Decide screen says what's left this month. Places whose typical cost fits what's left per weekly outing get a small ranking nudge; nothing is ever hidden and there is no warning, going over just shows "X above plan". Typical costs per price level are placeholders in `src/config/budget.ts`.
- **Trying it out:** Settings has a demo button that makes your last decided meal look 30 hours old, so you don't have to wait until tomorrow morning.

Code: due-date and history rules are pure functions in `src/lib/checkin/` and `src/lib/budget.ts`, with tests. Screens are in `src/features/checkin/` and `src/features/budget/`.

## Shareable city guide (Phase 5)

`/guide` (the "My Belgrade" tab) builds a public, read-only page from the places the couple would go back to, grouped by occasion (Parents visiting, Impressive but not stuffy, Cheap and late, Worth the wait; untagged favorites go under "More places we love"). A place appears under every occasion it is tagged with.

- **Sharing is off by default.** Turn it on to get a link of the form `/g/<10 random characters>`. "Make a new link" replaces it and the old one stops working. Turning sharing off closes the page; an unknown, private or replaced link all show the same "not available" page.
- **Public page:** works without an account, mobile-first, with an EN/SR switch for the visitor. It is marked `noindex` so it stays out of search results.
- **What's shown:** place name, area, cuisine, price level, Maps (and Instagram, if saved) links, and optionally the couple's dish tip. **Never shown:** what you spent, dates, your names (unless you put them in the title), your notes on the want-to-try list, or any internal id.
- **Privacy boundary:** `buildPublicGuide` in `src/lib/guide.ts` is the only thing that produces the public data, and its tests check that amounts, dates and ids can't leak. The Supabase version should expose the guide only through a server function returning this same `PublicGuide` shape.
- **Analytics:** `guide_shared` is recorded when the owner copies or shares the link, and `guide_viewed` once per visit to a public guide. Neither stores personal data.

Link previews (the title and image shown when the link is pasted into a chat) need the page to be rendered on a server, because chat apps read the HTML before any JavaScript runs. This single-page app can't do that, so previews will be generic until the backend step: add a small server or edge function for `/g/:slug` that returns the guide title and an image in `<meta property="og:...">` tags (and a dynamic image for the card).

Code: `src/features/guide/` (owner page, public page, shared `GuideView`), `src/data/local/guides.ts`.

## Known limits of the front-end-only build

- Sign-in is a local stand-in; Google/Apple sign-in are disabled until the backend exists.
- The partner link only works in the browser that created it, because tokens and lists live in that browser's localStorage. A partner on another device needs the Supabase backend. The `PartnerAccess` interface in `src/data/ports.ts` is where that swaps in.
- The session link, like the partner link, only works in the browser that created it. Until Supabase is connected, use "hand over the phone" for two people on one device.
- The morning-after prompt only appears when someone opens the app (no email or push yet).
- The public guide link, like the partner link, only opens in the browser that created it, and has no rich link preview (see above).
- Cuisine names (e.g. "Serbian") and the couple's own tips are shown as entered; only the app's labels are translated.
