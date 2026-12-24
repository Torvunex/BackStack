# Deploying BackStack

Two deployables plus a database:

| Piece | What | Current host |
|---|---|---|
| Web | Next.js app in `apps/web` | Vercel: `https://back-stack.vercel.app` |
| API | Express app in `apps/api` | Render: `https://backstack.onrender.com` (Singapore) |
| DB | PostgreSQL 17 | Neon, `ap-southeast-1` (Singapore) |

Redis is in `docker-compose.yml` but nothing uses it yet, so don't provision it.

## How the browser reaches the API

The browser never calls Render directly. It calls `/api/*` on the web app, and `apps/web/src/proxy.ts` forwards those requests to the API.

- **Why:** the session cookie (`bs_session`) is `HttpOnly; Secure; SameSite=Lax`. Because the browser only talks to the web app's domain, the cookie belongs to that domain and login works without a custom domain. Do not loosen the cookie to `SameSite=None`.
- **Visitor IP:** every forwarded request reaches the API from Vercel's servers. So the proxy adds the visitor's real IP (`x-client-ip`, taken from Vercel's `x-real-ip`) and a shared secret (`x-proxy-secret`). The API uses that IP for the login and sign-up rate limits **only when the secret matches**. Without it, the API falls back to the connecting IP, so nobody can dodge the limits by calling Render directly with a fake header.
- **Server-side rendering** (`apps/web/src/lib/session.ts`) calls the API directly at `API_URL`, sending the visitor's cookie.

If you later move to a custom domain (`app.` and `api.` subdomains), the proxy can stay as it is.

## Environment variables

### API (Render)

| Var | Value | Notes |
|---|---|---|
| `DATABASE_URL` | Neon **pooled** connection string | Copy it from `.env.neon`, never from chat. Use `sslmode=verify-full`, not Neon's default `sslmode=require`: `pg` warns that `require` changes meaning in its next major version, and `verify-full` also checks Neon's certificate |
| `WEB_ORIGIN` | `https://back-stack.vercel.app` | Exact origin, no trailing slash. It is the CORS allow-origin |
| `NODE_ENV` | `production` | Turns on the `Secure` cookie flag |
| `TRUST_PROXY` | `1` | Render puts one proxy in front of the app |
| `PROXY_SECRET` | random string, at least 32 characters | **Must match the web app's `PROXY_SECRET`.** Without it, all visitors share one rate limit |
| `PORT` | injected by Render | Defaults to 4000 |
| `SESSION_TTL_DAYS` | optional, default 30 | |
| `EMAIL_API_KEY` | Brevo API key (SMTP & API → API keys) | Secret. With `EMAIL_FROM`, turns on password reset email |
| `EMAIL_FROM` | the sender address verified in Brevo | Must be verified in Brevo (Senders), or Brevo refuses the email |

### Web (Vercel)

| Var | Value | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://back-stack.vercel.app` | The web app's own URL, so browser calls go through the proxy. Inlined at build time, so redeploy after changing it. Production builds fail if it's unset. Preview builds may leave it unset: the browser then calls `/api/*` on the preview's own address |
| `API_URL` | `https://backstack.onrender.com` | Where the proxy and server-side rendering send API requests. Set it for Preview too, or previews can't reach the API |
| `PROXY_SECRET` | same value as the API's | Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `NEXT_PUBLIC_VIDEO_EMBED_BASE` | optional | Video host is still undecided |
| `NEXT_PUBLIC_DISCORD_URL` | optional | An `https://` invite link. Unset hides every community link. Inlined at build time, so redeploy after changing it |

## Steps

1. **Database.** Create the Neon project in Singapore and run the migration (step 3).
2. **API (Render).** Create a Node web service from this repo, region Singapore.
   - Root directory: blank (repo root, npm workspaces)
   - Node: 24, pinned by `engines` in `package.json` (Render and Vercel both read it)
   - Build: `npm ci --include=dev && npm run build --workspace=@backstack/api`
     Keep `--include=dev`. Render sets `NODE_ENV=production`, which makes a plain `npm ci` skip dev dependencies, including TypeScript, and the build then fails with `tsc` not found.
   - Start: `npm run start --workspace=@backstack/api`
   - The free instance sleeps after about 15 idle minutes. `.github/workflows/keep-api-awake.yml` calls `/api/v1/live` every 10 minutes to keep it up; `/live` skips the database so Neon can still suspend. If you move to a paid Render plan, delete that workflow.
   - Set the API env vars above.
3. **Migrate** (once, and after every schema change), using the Neon **direct** (unpooled) URL:
   `npm run db:migrate --workspace=@backstack/api`
   `drizzle-kit` is a dev dependency, so run this from your machine.
4. **Web (Vercel).** Import the repo with root directory `apps/web` and set the web env vars. The lesson MDX in `/content` is bundled by `outputFileTracingIncludes` in `next.config.ts`.
   - Pages render in Singapore (`sin1`), set by `apps/web/vercel.json`, next to the API and database. Vercel's default is Washington (`iad1`), which put every API call from a page on a round trip to the US and back.
5. **Redeploy both** after changing `PROXY_SECRET`, so the two sides match.

## Smoke test

1. `GET https://back-stack.vercel.app/api/health` returns 200 with `db: "ok"`, and `commit` matches the commit Render shows for the deploy.
2. Open `https://back-stack.vercel.app/register` and create an account.
3. Open a lesson, press Complete, and check that it shows as completed and a reload keeps it.
4. In devtools, check that `bs_session` belongs to `back-stack.vercel.app` and has `HttpOnly`, `Secure` and `SameSite=Lax`.
5. Sign out. `/learn` shows the signed-out state, and a reload does not restore the session.
6. Try a wrong password 11 times from one browser. The 11th attempt gets 429, and a different network can still try.

### Results

- **2026-12-05:** steps 1–5 passed on the live site with a throwaway account, which was deleted afterwards. A second throwaway-account run confirmed that made-up lesson slugs get 404 and award no XP.
- **2026-12-05, step 6:** passed on the live site. Ten wrong passwords got 401 and the eleventh got 429, with `x-ratelimit-source: visitor` on every response. The "different network" half was covered by unit tests and a local run, because the test machine has no second address.
- **Known limitation (fixed by migration `0005`):** rate-limit counters lived in the API's memory, so they reset whenever Render restarted or redeployed the API, including after it slept. One reset happened mid-test, during a deploy. They are now kept in the `rate_limits` table; see "Deploying rate limits kept in Postgres" below.

## Deploying the web redesign (onboarding, skip mode, password reset)

Do these in order. Merging to `main` triggers both deploys (Render and Vercel), so step 1 must happen before the merge. Nothing here is done by the build; the owner runs the migration.

1. **Run migration `0001` on Neon before merging to `main`.** The file is `apps/api/drizzle/0001_onboarding_skips_resets.sql`. Run it with the Neon **direct** (unpooled) URL, as in step 3 above (`npm run db:migrate --workspace=@backstack/api`). The new API reads the tables and columns it adds, so deploying it first would make `/learn`, `/welcome` and sign-in fail.
2. **Let the Render API go live first, then check it.** After the merge, wait for the Render deploy to finish and check that `GET https://backstack.onrender.com/api/v1/auth/password/status` returns JSON (`{"resetAvailable":false}`), not a 404 page. This proves the new API is serving.
3. **Only then let Vercel deploy the web app** (or redeploy it if it built first). The new web app expects the new API; with an old API it cannot show reset, skip or onboarding correctly.

Settings to check on Render before the merge:

- **`NODE_ENV=production`.** Confirm `NODE_ENV=production` is set in the Render dashboard. The API also refuses the console mailer whenever Render's own `RENDER` variable is set, so live password-reset links are never printed to the logs; with no email provider, the reset page shows "temporarily unavailable" and no link is written anywhere.
- **Node 22.18 or newer.** The API imports the shared TypeScript package (`packages/shared`) directly and relies on Node's built-in type stripping, which is on by default from 22.18. The repo pins Node 24 in `engines`, which satisfies this. Keep `packages/shared` as a real workspace directory: do not copy it into `node_modules` or publish it, because type stripping does not run on files under `node_modules`.
- **Password reset email goes through Brevo.** Set both `EMAIL_API_KEY` and `EMAIL_FROM` to turn it on; with either missing, reset stays "temporarily unavailable". Render's free tier blocks SMTP, which is why it uses Brevo's HTTP API. Until there is a domain of our own, the sender is a verified personal address, so some reset emails may land in spam.
- **Nothing new on Vercel.** No new env vars, no new build settings.

Before the first release after this change, check on a local API that `npm run build -w @backstack/api` and then `node -e 'import("./dist/app.js").then(() => console.log("ok"))'` from `apps/api` prints `ok`.

## Deploying the Lab (challenges and the `backstack-lab` command)

Do these in order: **migrate, publish, merge.** Merging to `main` triggers both deploys, and the site then tells learners to run `npx backstack-lab`, so the package name must already be yours and the tables must already exist. The build does not run the migration or publish the package; the owner does both.

1. **Run migration `0003_lab` on Neon before anything else.** The file is `apps/api/drizzle/0003_lab.sql`. It adds three tables: `lab_link_codes`, `lab_devices` and `lab_passes`. The new API reads these tables, so deploying it first would make every `/api/v1/lab/*` route fail.
   - **First set `$env:DATABASE_URL` in the terminal to the Neon direct (unpooled) URL.** `drizzle.config.ts` silently falls back to the local database when `DATABASE_URL` is unset, and the run then looks like a success while Neon is untouched. Check the variable is set before you run the migration.
   - Run `npm run db:migrate --workspace=@backstack/api`, as in step 3 above.
   - **Check afterwards that the three tables exist on Neon**, for example in the Neon SQL editor: `select table_name from information_schema.tables where table_schema = 'public' and table_name like 'lab_%' order by 1;` It must return `lab_devices`, `lab_link_codes` and `lab_passes`.
2. **Publish `backstack-lab`** from `packages/lab-cli` with `npm publish`, signed in to the owner's npm account. This claims the name before any learner is told to use it. `npm run build` runs first (the `prepublishOnly` script bundles the command into `dist`). The package declares `"engines": { "node": ">=20.3" }`. Bump `version` in `packages/lab-cli/package.json` for every new release, because npm refuses to publish the same version twice. Until step 3 is live, the command works but cannot save a pass (it says "Not saved").
3. **Merge to `main`.** This deploys the API to Render and the site to Vercel.
4. **After the Render deploy, check the new routes are live.** Send `POST https://backstack.onrender.com/api/v1/lab/link/token` with the body `{}`. It must answer **400 with a JSON error**, not a 404 page. A 400 proves the new API is serving and validating.
5. **Smoke test** from any folder: `npx backstack-lab@latest list`. It must print the seven challenges.

Notes:

- **Nothing new on Render or Vercel.** No new env vars and no new build settings. The command talks to `https://back-stack.vercel.app` by default, and the proxy forwards `/api/*` to Render as usual.
- **`BACKSTACK_API_URL` and `BACKSTACK_WEB_URL`** are only for development, to point the command at a local API and web app. Learners never set them.
- **Order matters:** migrate, then publish, then merge. A published command that runs before the new API is live only fails to save passes, and says so; a site that points learners at an unpublished name would send them to someone else's package.

## Deploying rate limits kept in Postgres (migration 0005)

Rate-limit counters move from the API's memory into a new `rate_limits` table, so a restart, deploy or wake-up no longer hands out fresh attempts. Each row holds the limiter's name, a SHA-256 hash of the visitor's key (never the IP or email itself), the hit count and when the window ends. The API deletes ended windows on start and every 6 hours.

Do these in order. The new API reads and writes `rate_limits` on login, sign-up, password and Lab requests, so deploying it before the table exists makes those requests fail with 500.

1. **Run migration `0005` on Neon** with the **direct** URL, from the repo folder in PowerShell. The first command asks for the URL without echoing it:
   ```powershell
   $s = Read-Host "Neon direct URL" -AsSecureString; $env:DATABASE_URL = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
   npm run db:migrate --workspace=@backstack/api
   Remove-Item Env:DATABASE_URL
   ```
   If `DATABASE_URL` is unset, `drizzle.config.ts` falls back to the local Docker database and migrates that instead, with no error. Check on Neon that `rate_limits` exists. The migration only adds a table, so the API already live keeps working.
2. **Merge, then deploy the API on Render** (Manual Deploy → Deploy latest commit, unless Auto-Deploy is on).
3. **Check:** `GET https://back-stack.vercel.app/api/health` shows the new commit, and signing in still works.

Nothing new on Vercel: no env vars and no build settings.
