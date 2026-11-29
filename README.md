# TableMatch (working name)

![TableMatch: decide where to eat together, remember where you've been, share your Belgrade](docs/images/cover.png)

A mobile-first PWA that helps couples in Belgrade decide where to eat, remembers where they've been, and turns their favorites into a shareable city guide.

1. **Decide together** in under a minute: each person secretly picks up to 3 places and only the overlap is revealed ("Secret 3").
2. **The morning after**, one tap: "Would you go back?" builds the couple's log with almost no effort.
3. **Share "My Belgrade"**: a public, read-only guide built from the places they'd return to, grouped by occasion.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/images/welcome.png" width="180" alt="Sign in or create an account"><br><sub>Sign in</sub></td>
    <td align="center"><img src="docs/images/home.png" width="180" alt="Home, with the morning-after prompt"><br><sub>Home</sub></td>
    <td align="center"><img src="docs/images/want-to-try.png" width="180" alt="The shared want-to-try list"><br><sub>Want to try</sub></td>
    <td align="center"><img src="docs/images/secret-picks.png" width="180" alt="Secretly picking up to three places"><br><sub>Secret 3</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/reveal.png" width="180" alt="Only the place you both picked is revealed"><br><sub>The reveal</sub></td>
    <td align="center"><img src="docs/images/decided.png" width="180" alt="It's decided"><br><sub>Decided</sub></td>
    <td align="center"><img src="docs/images/check-in.png" width="180" alt="Would you go back? One-tap check-in"><br><sub>Next morning</sub></td>
    <td align="center"><img src="docs/images/my-belgrade.png" width="180" alt="The public My Belgrade guide"><br><sub>My Belgrade</sub></td>
  </tr>
</table>

<sub>Captured from the demo build with sample data. The restaurant names are placeholders.</sub>

> **Current state: front end only.** React + Vite + TypeScript with no backend. All data lives in the browser (localStorage) behind interfaces, so Supabase can replace it later without UI changes. See [Known limits](#known-limits) before relying on it for anything real.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
```

Sign in with any email (it is a local stand-in), enter two names, and you're in. Open the app on a phone via your computer's IP, or in a narrow browser window.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Type check + production build (also generates the PWA service worker) |
| `npm run preview` | Serve the production build locally |
| `npm test` | All tests (Vitest) |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | oxlint |

## Environment variables

Copy `.env.example` to `.env.local`. Variables must start with `VITE_` and end up in the public bundle, so **never put secrets in them**.

| Variable | Purpose |
|---|---|
| `VITE_ADMIN_EMAILS` | Comma-separated emails allowed to open `/admin/metrics`. Empty: anyone signed in during development, nobody in production. This only hides the page; the server must enforce it once there is one. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Not used yet. Added when the backend is connected. The service-role key must never be a `VITE_` variable. |

## Try the whole loop

1. **Home → Decide for tonight.** Pick a mood, start a session, pick up to 3 places.
2. Tap **"hand over the phone"** to pick as the partner (or open the partner's personal link from Home in a private window of the same browser).
3. Pick the same place to see the reveal; try a veto, or pick different places to see the fallback.
4. **Settings → "Pretend our last meal was yesterday"**, then answer the prompt on Home.
5. Add an amount to see the budget card; open **My Belgrade**, turn sharing on and open the link.

## How it works

```
src/
  config/        brand.ts (the name: rename the app here), decision.ts, budget.ts, occasions.ts
  domain/        types.ts: the data model, mirroring the future Supabase tables
  data/
    ports.ts     the interfaces the UI depends on (auth, couples, restaurants, wishlist,
                 partners, sessions, check-ins, guides, events)
    local/       localStorage implementations of those interfaces
    seed/        restaurants.seed.json: 50 PLACEHOLDER Belgrade places, validated on load
  lib/
    decision/    the Secret 3 rules as pure functions (engine, candidates, week)
    checkin/     when a check-in is due, what answers mean for future sessions
    budget.ts, guide.ts, metrics.ts, money.ts, time.ts, links.ts
  features/      list, decide, checkin, budget, guide, partner, admin (screens + hooks)
  i18n/          English (default) and Serbian Latin
docs/analytics.sql    events table and the weekly metrics views, for Supabase
```

The rules live in plain functions with no UI or storage, which is why they are well tested.

### Decision session

- **Candidates:** 12 places: want-to-try and would-go-back places first, then the curated list. Filters (mood, budget, area, cuisine, distance) always apply. Fewer than 3 matches blocks starting. "No" places are never offered; "something new" skips anywhere you've been.
- **Picks:** 1 to 3 per person, in tap order (first counts most), locked once submitted.
- **Reveal:** only places both picked, best combined rank first. A tie at the top offers a random draw.
- **No overlap:** the owner's picks are offered and the partner chooses one.
- **Veto:** one per person per Monday-to-Sunday week (Belgrade time), across sessions. It strikes a matched place or a fallback proposal.
- **Expiry:** an unfinished session closes after 12 hours; starting a new one cancels an open one.
- **Privacy:** each person only ever receives their own `SessionView`, which never contains the other person's picks.

Tune the numbers in `src/config/decision.ts`.

### Partner without an account

The owner sends a personal link (`/p/<token>`) once. It opens the shared want-to-try list and the current session, remembers the device, and needs no install or sign-up.

### Check-in and budget

From 06:00 Belgrade time the day after a decision the owner (or partner) is asked "Would you go back?" (Yes / For the right occasion / No). One tap saves it; dish notes, occasion tags and the amount spent are optional. Unanswered meals stop being asked about after 14 days. The log is at `/log`.

The optional monthly budget (Settings) shows a running total counted by the date of the meal. Places whose typical cost fits what's left per weekly outing get a small ranking nudge; nothing is hidden and there is no warning. The typical costs in `src/config/budget.ts` are placeholders.

### Shareable guide

`/guide` builds `/g/<10 random characters>` from the places the couple would go back to, grouped by occasion. Sharing is **off by default**; "Make a new link" replaces the old one. The public page needs no account, has its own EN/SR switch and is `noindex`.

Shown: place name, area, cuisine, price, Maps/Instagram links, optionally the couple's dish tip. **Never shown:** amounts, dates, names (unless in the title), want-to-try notes, internal ids. `buildPublicGuide` in `src/lib/guide.ts` is the only code that produces public data, and its tests guard the boundary.

## Analytics

Events: `session_started`, `partner_joined`, `overlap_found`, `session_decided`, `check_in_completed`, `guide_shared`, `guide_viewed`. They carry ids and counts only: no names, emails, amounts or notes, and no cookies or IP addresses.

Definitions (shared by `src/lib/metrics.ts` and `docs/analytics.sql`, which are tested against each other):

- **Weekly active couples:** couples where the owner or partner did anything that week. Visitors to a guide never count.
- **Decision rate:** sessions that ended in a decision ÷ sessions started, by the week the session started (a session decided later still counts as decided).
- **Time to decide:** median seconds from start to decision, and the share decided within 60 seconds (the product goal).

`/admin/metrics` shows these. Today it only sees events recorded in the browser you're using, so **it cannot yet tell you how real couples behave**: that needs the backend.

## Languages

English is the default; Serbian (Latin) is available everywhere (Settings, and a compact switch on the welcome, partner and public guide pages). Strings are in `src/i18n/locales`. A test fails the build if a key is missing in either language, if Serbian uses a variable the code doesn't pass, or if a plural form is missing. Cuisine names and the couple's own notes are shown as entered.

## Replacing the restaurant list

Edit `src/data/seed/restaurants.seed.json` (same fields, `price` 1-3, unique names). It is validated on load and by `npm test`. Couples can also add places that are missing; those are stored separately.

## Testing

```bash
npm test
```

About 200 tests cover the decision rules (overlap, ties, fallback, vetoes and week boundaries, expiry, privacy of views), candidate ranking, check-in timing, budget maths, money parsing, the guide's privacy boundary, metrics, translations, and one end-to-end test that runs a couple through the whole loop. There is no browser end-to-end suite yet.

## Deployment

The app is a static single-page app. `vercel.json` adds the SPA fallback, caching, and security headers (including a Content-Security-Policy).

1. Push the repository to GitHub (or use `vercel` from the CLI).
2. In Vercel, **Add New → Project**, import the repository. The Vite framework is detected; build command `npm run build`, output `dist`.
3. Under **Settings → Environment Variables**, set `VITE_ADMIN_EMAILS` for Production if you want the metrics page.
4. Deploy, then add your domain under **Settings → Domains**.
5. After deploying, check: the page loads on a deep link (e.g. `/welcome`), the browser console shows no Content-Security-Policy errors, and on a phone the browser offers **Add to Home Screen** (install needs HTTPS; the service worker only runs in the production build).

> A deployment today is useful for showing the design and flows. **It is not yet a way to validate real usage:** every visitor's data stays in their own browser, so partner links, session links and the public guide only work on the device that created them, and the analytics cannot be collected centrally.

If you add a backend host (Supabase), add it to `connect-src` in the Content-Security-Policy in `vercel.json`.

## Supabase backend

Set `VITE_BACKEND=supabase` (plus `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, see `.env.example`) to use the real backend. `local` (the default) keeps everything in the browser for demos and fast tests.

**What is on the backend now** (protected by row-level security, so each owner can only reach their own couple's rows): sign-in with email and password (create account, sign in, reset a forgotten password; Google once it is switched on in the project), the couple and partner name, restaurants (the curated list plus places a couple adds), the want-to-try list, check-ins, and guide settings. The schema is in `supabase/migrations/`, the curated restaurants in `supabase/seed.sql` (generated from `src/data/seed/restaurants.seed.json`), and the security tests in `supabase/tests/rls_impersonation.sql`.

**Still on the device for now** (so they only work on the device that created them): decision sessions and analytics events, the partner's personal link, and public access to the guide. They move to server functions in the next phases of the plan:

| Interface | Plan |
|---|---|
| `SessionRepository` | Server functions that apply the rules in `src/lib/decision` and return only each person's `SessionView`; the table has no client access because it holds both people's secret picks |
| `PartnerAccess` | A link derived on the server (`HMAC(secret, partner id + rotation)`), exchanged for an httpOnly cookie; the partner has no Supabase login |
| `GuideRepository.getPublicBySlug` / `recordView` | A server function returning only the `PublicGuide` shape; also renders link previews |
| `EventTracker` | Insert into the `events` table from `docs/analytics.sql`; reads restricted to admins |

Changing the database: add a migration file under `supabase/migrations/`, apply it, re-run the security test, and regenerate `src/data/supabase/database.types.ts`. The first-time setup steps are in `docs/backend-setup.md`.

## Known limits

- **Partly on a backend:** with `VITE_BACKEND=supabase` your lists, check-ins and guide settings are saved in the cloud, but decision sessions, the partner link and the public guide link still only work on the device that created them (see above). With `local`, sign-in is a stand-in and nothing leaves the browser.
- **No rich link previews** for the guide link (the image and title in a chat): they need server rendering.
- **The morning prompt** only appears when someone opens the app (no email or push).
- **Service worker and offline behavior are untested** in the environment this was built in (the embedded browser doesn't support service workers). The build generates the worker and caches the app shell and fonts; please check install and offline on a real phone.
- **Placeholder data:** the restaurant list and the typical meal costs are invented.
- **Automated accessibility checks** were limited to a hand-written audit (names, headings, landmarks, touch targets, contrast) on the main screens; no screen-reader testing yet.
