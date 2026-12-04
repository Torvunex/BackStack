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

### Web (Vercel)

| Var | Value | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://back-stack.vercel.app` | The web app's own URL, so browser calls go through the proxy. Inlined at build time, so redeploy after changing it. Vercel builds fail if it's unset |
| `API_URL` | `https://backstack.onrender.com` | Where the proxy and server-side rendering send API requests |
| `PROXY_SECRET` | same value as the API's | Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `NEXT_PUBLIC_VIDEO_EMBED_BASE` | optional | Video host is still undecided |

## Steps

1. **Database.** Create the Neon project in Singapore and run the migration (step 3).
2. **API (Render).** Create a Node web service from this repo, region Singapore.
   - Root directory: blank (repo root, npm workspaces)
   - Node: 24, pinned by `engines` in `package.json` (Render and Vercel both read it)
   - Build: `npm ci --include=dev && npm run build --workspace=@backstack/api`
     Keep `--include=dev`. Render sets `NODE_ENV=production`, which makes a plain `npm ci` skip dev dependencies, including TypeScript, and the build then fails with `tsc` not found.
   - Start: `npm run start --workspace=@backstack/api`
   - Set the API env vars above.
3. **Migrate** (once, and after every schema change), using the Neon **direct** (unpooled) URL:
   `npm run db:migrate --workspace=@backstack/api`
   `drizzle-kit` is a dev dependency, so run this from your machine.
4. **Web (Vercel).** Import the repo with root directory `apps/web` and set the web env vars. The lesson MDX in `/content` is bundled by `outputFileTracingIncludes` in `next.config.ts`.
5. **Redeploy both** after changing `PROXY_SECRET`, so the two sides match.

## Smoke test

1. `GET https://back-stack.vercel.app/api/v1/health` returns `db: "connected"`.
2. Open `https://back-stack.vercel.app/register` and create an account.
3. Open a lesson, press Complete, and check that XP increases and a reload keeps it.
4. In devtools, check that `bs_session` belongs to `back-stack.vercel.app` and has `HttpOnly`, `Secure` and `SameSite=Lax`.
5. Sign out. `/learn` shows the signed-out state, and a reload does not restore the session.
6. Try a wrong password 11 times from one browser. The 11th attempt gets 429, and a different network can still try.

### Results

- **2026-12-05:** steps 1–5 passed on the live site with a throwaway account, which was deleted afterwards. A second throwaway-account run confirmed that made-up lesson slugs get 404 and award no XP.
- **2026-12-05, step 6:** passed on the live site. Ten wrong passwords got 401 and the eleventh got 429, with `x-ratelimit-source: visitor` on every response. The "different network" half was covered by unit tests and a local run, because the test machine has no second address.
- **Known limitation:** rate-limit counters live in the API's memory, so they reset whenever Render restarts or redeploys the API, including after it sleeps. One reset happened mid-test, during a deploy.
