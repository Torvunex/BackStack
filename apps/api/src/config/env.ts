import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  WEB_ORIGIN: z.string().url(),
  PORT: z.coerce.number().int().positive().default(4000),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(30),
});

export const loadEnv = (source: NodeJS.ProcessEnv = process.env) => schema.parse(source);
export type Env = z.infer<typeof schema>;
