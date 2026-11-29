import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
    PORT: z.coerce.number().default(4000),
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    WEB_ORIGIN: z.string().min(1),
    DATABASE_URL: z.string().min(1),
});

export const env = envSchema.parse(process.env);