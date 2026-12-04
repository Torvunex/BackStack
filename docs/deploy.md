# Deploying BackStack

Two deployables plus a database:

| Piece | What | Suggested host (free/cheap) |
|---|---|---|
| Web | Next.js app in `apps/web` | Vercel (free tier) |
| API | Express app in `apps/api` | Any Node host (Render, Railway, Fly.io) |
| DB | PostgreSQL 17 | Managed Postgres from the same host, or Neon |

Redis is in `docker-compose.yml` but nothing uses it yet, so don't provision it.

## The one constraint that will bite: same-site domains

The session cookie (`bs_session`) is `HttpOnly; SameSite=Lax; Secure` in production. The browser calls the API directly with `credentials: "include"`.

A `Lax` cookie is only sent on requests that are **same-site**. So the web app and API must share a registrable domain:

- OK: `app.example.com` (web) and `api.example.com` (API)
- NOT OK: `backstack.vercel.app` and `backstack-api.onrender.com`. These are cross-site, so login appears to succeed but `/auth/me` returns 401.

Buy or reuse a domain and point two subdomains at the hosts. Do not loosen the cookie to `SameSite=None` to work around this.

## Environment variables

### API (`apps/api`)

| Var | Value | Notes |
|---|---|---|
| `DATABASE_URL` | host-provided connection string | Append `?sslmode=require` if the host needs TLS |
| `WEB_ORIGIN` | `https://app.example.com` | Exact origin, no trailing slash. It is the CORS allow-origin |
| `NODE_ENV` | `production` | Turns on the `Secure` cookie flag |
| `TRUST_PROXY` | `1` | Hosts put one proxy in front. Without this the login rate limiter sees the proxy IP, so all users share one limit |
| `PORT` | usually injected by the host | Defaults to 4000 |
| `SESSION_TTL_DAYS` | optional, default 30 | |

### Web (`apps/web`)

| Var | Value | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api.example.com` | Inlined at build time, so redeploy after changing it |
| `API_URL` | optional | Server-side API URL if different from the public one |
| `NEXT_PUBLIC_VIDEO_EMBED_BASE` | optional | Video host is still undecided |

## Steps

1. **Database.** Create the managed Postgres and copy its connection string.
2. **API.** Create a Node service from this repo.
   - Root directory: repo root (npm workspaces)
   - Node: 24, pinned by `engines` in `package.json` (Render and Vercel both read it)
   - Build: `npm ci --include=dev && npm run build --workspace=@backstack/api`
     Keep `--include=dev`. The host sets `NODE_ENV=production`, which makes a plain `npm ci` skip dev dependencies, including TypeScript, and the build then fails with `tsc` not found.
   - Start: `npm run start --workspace=@backstack/api`
   - Set the API env vars above.
3. **Migrate** (once, and after every schema change), with the production `DATABASE_URL` set:
   `npm run db:migrate --workspace=@backstack/api`
   `drizzle-kit` is a dev dependency, so run this where dev dependencies are installed (your machine, or the build step).
4. **Web.** Import the repo into Vercel with root directory `apps/web`. Set the web env vars. The lesson MDX is read from `/content` at the repo root, so keep "include files outside root directory" enabled.
5. **Domains.** Attach `app.` and `api.` subdomains; wait for TLS.

## Smoke test (record results below)

1. `GET https://api.example.com/api/v1/health` returns `db: "connected"`.
2. Open `https://app.example.com/learn`, register a new account.
3. Open a lesson, press Complete, confirm XP increases and a reload keeps it.
4. Check devtools: `bs_session` has `HttpOnly`, `Secure`, `SameSite=Lax`.
5. Sign out; `/learn` shows signed-out state and a reload does not restore the session.
6. Hit login with a wrong password 11 times from one browser. The 11th should get 429.

### Results

_Not yet run._
