import { loadEnv } from "./config/env.js";
import { createApp } from "./app.js";
import { loadLessonSlugs } from "./progress/lessons.js";
import { db, pool } from "./db/index.js";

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
