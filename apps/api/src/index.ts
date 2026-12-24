import { loadEnv } from "./config/env.js";
import { createApp } from "./app.js";
import { loadLessonSlugs } from "./progress/lessons.js";
import { db, pool } from "./db/index.js";
import { deleteExpiredResets, deleteExpiredSessions } from "./auth/service.js";
import { pickMailer } from "./auth/mailer.js";
import { deleteExpiredRateLimits } from "./db/rateLimitStore.js";

const env = loadEnv();
// Fail at startup, not on the first request, if the lessons are missing.
const lessonSlugs = loadLessonSlugs();
console.log(`Loaded ${lessonSlugs.size} lessons`);
const mailer = pickMailer(env);
if (!mailer) console.warn("No email provider configured: password reset is unavailable");
const app = createApp({
  webOrigin: env.WEB_ORIGIN,
  trustProxy: env.TRUST_PROXY,
  proxySecret: env.PROXY_SECRET,
  lessonSlugs,
  mailer,
  db,
  // Render sets this on every deploy; elsewhere it is unset and /api/health shows commit: null.
  commit: process.env.RENDER_GIT_COMMIT,
  pingDb: async () => {
    const r = await pool.query("select now() as now");
    return String(r.rows[0].now);
  },
});

app.listen(env.PORT, () => {
  console.log(`BackStack API listening on :${env.PORT}`);
});

// Expired sessions and reset links can never be used again, so delete them. Runs on every start
// (the host sleeps when idle, so that covers each wake-up) and every 6 hours.
const SESSION_CLEANUP_INTERVAL_MS = 6 * 60 * 60_000;
async function cleanUpSessions() {
  try {
    const n = await deleteExpiredSessions(db);
    if (n > 0) console.log(`Deleted ${n} expired sessions`);
  } catch (e) {
    console.error("Expired session cleanup failed", e);
  }
  try {
    const n = await deleteExpiredResets(db);
    if (n > 0) console.log(`Deleted ${n} expired password reset links`);
  } catch (e) {
    console.error("Expired password reset cleanup failed", e);
  }
  try {
    const n = await deleteExpiredRateLimits(db);
    if (n > 0) console.log(`Deleted ${n} expired rate-limit counters`);
  } catch (e) {
    console.error("Expired rate-limit cleanup failed", e);
  }
}
void cleanUpSessions();
setInterval(cleanUpSessions, SESSION_CLEANUP_INTERVAL_MS).unref();
