import { loadEnv } from "./config/env.js";
import { createApp } from "./app.js";
import { loadLessonSlugs } from "./progress/lessons.js";
import { db, pool } from "./db/index.js";
import { deleteExpiredSessions } from "./auth/service.js";

const env = loadEnv();
// Fail at startup, not on the first request, if the lessons are missing.
const lessonSlugs = loadLessonSlugs();
console.log(`Loaded ${lessonSlugs.size} lessons`);
const app = createApp({
  webOrigin: env.WEB_ORIGIN,
  trustProxy: env.TRUST_PROXY,
  proxySecret: env.PROXY_SECRET,
  lessonSlugs,
  db,
  pingDb: async () => {
    const r = await pool.query("select now() as now");
    return String(r.rows[0].now);
  },
});

app.listen(env.PORT, () => {
  console.log(`BackStack API listening on :${env.PORT}`);
});

// Expired sessions can never be used again, so delete them. Runs on every start
// (the host sleeps when idle, so that covers each wake-up) and every 6 hours.
const SESSION_CLEANUP_INTERVAL_MS = 6 * 60 * 60_000;
async function cleanUpSessions() {
  try {
    const n = await deleteExpiredSessions(db);
    if (n > 0) console.log(`Deleted ${n} expired sessions`);
  } catch (e) {
    console.error("Expired session cleanup failed", e);
  }
}
void cleanUpSessions();
setInterval(cleanUpSessions, SESSION_CLEANUP_INTERVAL_MS).unref();
