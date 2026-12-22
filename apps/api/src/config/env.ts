import { config } from "dotenv";
import { resolve } from "node:path";
import { z } from "zod";

// Workspace scripts run from apps/api; the shared .env lives at the repo root.
config({ quiet: true });
config({ path: resolve(process.cwd(), "../../.env"), quiet: true });

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  WEB_ORIGIN: z.string().url(),
  PORT: z.coerce.number().int().positive().default(4000),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  PROXY_SECRET: z.string().min(32).optional(),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
  NODE_ENV: z.string().optional(),
  // Render sets RENDER on its services; used to keep the console mailer off there.
  RENDER: z.string().optional(),
  // Brevo (password reset email): both set turns reset on. EMAIL_FROM must be a sender verified in Brevo.
  EMAIL_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().optional(),
});

export const loadEnv = (source: NodeJS.ProcessEnv = process.env) => schema.parse(source);
export type Env = z.infer<typeof schema>;
