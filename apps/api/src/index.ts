import { loadEnv } from "./config/env.js";
import { createApp } from "./app.js";
import { db, pool } from "./db/index.js";

const env = loadEnv();
const app = createApp({
  webOrigin: env.WEB_ORIGIN,
  trustProxy: env.TRUST_PROXY,
  proxySecret: env.PROXY_SECRET,
  db,
  pingDb: async () => {
    const r = await pool.query("select now() as now");
    return String(r.rows[0].now);
  },
});

app.listen(env.PORT, () => {
  console.log(`BackStack API listening on :${env.PORT}`);
});
