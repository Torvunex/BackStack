# BackStack

A full-stack monorepo for a backend engineering learning platform and interactive lab (`apps/web` + `apps/api`).

## Architecture
- **`apps/web`** — Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, bilingual UI (`en` / `bn`), and theme preferences.
- **`apps/api`** — Express 5, TypeScript, Zod environment validation, Helmet, CORS with credentials, Cookie Parser, and PostgreSQL via Drizzle ORM.
- **Infrastructure (`docker-compose.yml`)** — Local PostgreSQL 17 and Redis 7 containers with healthchecks.

## Database schema (`apps/api/src/db/schema.ts`)
- `users`: profiles, timezone, XP, language and theme preferences
- `sessions`: hashed server-side session tokens
- `lesson_progress`: per-user track and lesson completion
- `challenge_submissions`: backend challenge submission logs
- `daily_activities`: timezone-aware streak calendar entries
- `projects`: user portfolio project entries

## Run locally

### 1. Start PostgreSQL and Redis
```bash
docker compose up -d
```

### 2. Configure the API environment
```bash
cp apps/api/.env.example apps/api/.env
```
Update `apps/api/.env` if you change database or origin settings. (`.env` files are gitignored.)

### 3. Install dependencies and push the schema
```bash
npm install
npm run db:push --workspace=apps/api
```

### 4. Start the web and API apps
```bash
npm run dev:api
npm run dev:web
```
- API health check: `GET http://localhost:4000/api/v1/health`
- Web app: `http://localhost:3000`
