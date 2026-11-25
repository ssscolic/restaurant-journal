# Backend setup (Phase B0): steps only you can do

The backend plan is in the project README ("Connecting Supabase"). These are the one-time account and tooling steps. **Never paste keys or passwords into the chat or commit them.** Everything below is done in your own terminal or in the vendors' dashboards.

## 1. Install Docker Desktop

Supabase's local stack and the database security tests run in Docker.

```bash
brew install --cask docker
```

Open Docker Desktop once and finish its first-run prompts. Done when this prints a version:

```bash
docker --version
```

## 2. Create two Supabase projects

At <https://supabase.com/dashboard> create an organization, then two projects:

| Project name | Used for |
|---|---|
| `tablematch-staging` | Vercel preview deployments and QA |
| `tablematch-production` | The real launch (upgrade to the Pro plan before real users: free projects pause after about a week of low activity) |

- **Region:** pick an EU region close to Belgrade (Frankfurt, if offered).
- **Database password:** generate one and keep it in your password manager. You won't need it for day-to-day work.
- The free plan allows two active projects, which is exactly these two.

## 3. Log in and link the CLI to staging

```bash
supabase login
supabase link --project-ref <your-staging-project-ref>
```

The project ref is the short id in the project's URL (`https://<ref>.supabase.co`). It is not a secret. Done when `supabase projects list` shows both projects.

## 4. Link the Vercel project

```bash
vercel login
vercel link
```

Choose the existing project, or create one. Done when `.vercel/` appears (it is git-ignored).

## 5. Create the server-side secrets

Generate a different secret for each environment:

```bash
openssl rand -base64 32
```

Then, in the Vercel dashboard under **Settings → Environment Variables**, set these. Keep **Production** and **Preview** values separate (Preview points at staging):

| Name | Environments | Value |
|---|---|---|
| `SUPABASE_URL` | Preview / Production | The matching project's URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Preview / Production | The matching project's **service_role** key (Project Settings → API). Mark it **Sensitive**. |
| `PARTNER_TOKEN_SECRET` | Preview / Production | A different generated secret for each |
| `ADMIN_EMAILS` | Preview / Production | Your email |
| `VITE_SUPABASE_URL` | Preview / Production | Same URL as above (public) |
| `VITE_SUPABASE_ANON_KEY` | Preview / Production | The matching project's **anon** key (public by design) |
| `VITE_BACKEND` | leave unset for now | Set to `supabase` once the app is ready to use it (Phase B2) |

## 6. Check the spike

The spike (`api/health.ts`) proves the shared decision code runs inside a Vercel Function. When you're ready, tell me and I'll deploy a preview (or run it yourself):

```bash
vercel deploy
```

Open `<preview-url>/api/health`. Done when it returns `"ok": true` with both checks true. If it doesn't, that is exactly what the spike is for: we fix how the server code is built before writing more of it.

## What was done after these steps

Phases B1 and B2: the database schema, row-level security, the seed and the security tests, and the front end's connection (sign-in, couple, restaurants, list, check-ins, guide settings). Next is the server-function work (B3 onwards): sessions, the partner link, and the public guide.

## Security headers and the Supabase URL

`vercel.json` sets a Content-Security-Policy whose `connect-src` lists the Supabase project the browser may talk to (both `https://` and `wss://`). It currently names the development project. When you create the staging or production project, add its URL there too, or every sign-in and data request will be blocked in the deployed app.

## Sign-in settings (Supabase dashboard)

The app signs people in with **email and password**. These are authentication settings, so you make them yourself in the dashboard under **Authentication**:

| Where | Setting | Value |
|---|---|---|
| URL Configuration | Site URL | `http://localhost:5173` while developing, your real address later |
| URL Configuration | Redirect URLs | Add `http://localhost:5173/**` (and later your production address with `/**`). Used by the reset-password and confirmation links |
| Sign In / Providers → Email | Confirm email | See the note below |
| Sign In / Providers → Email | Minimum password length | The app requires 8; set the same here so the two agree |
| Attack Protection | Leaked password protection | Turn on if your plan has it: rejects passwords that appear in known breaches |
| Sign In / Providers → Google | Enable | Only when you want Google sign-in (needs a Google Cloud OAuth client) |
| Emails / SMTP | Custom SMTP | Required before real users: the built-in sender only emails your own team and allows about 2 emails an hour. Password reset and email confirmation both need it |

**Confirm email.** With it **off**, creating an account signs the person in immediately, with no email involved (easiest while developing). The downside: anyone can register an email address they don't own, so the app can't trust that an email belongs to the person using it. With it **on**, new accounts must click a link first; the app already handles that (it shows "Confirm your email"), but it needs custom SMTP to be usable. Recommended: off for now, on before real users.
