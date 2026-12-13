import matter from "gray-matter";
import { z } from "zod";

const text = z.string().trim().min(1);

const pickSchema = z.object({
  kind: z.literal("pick"),
  title: text,
  questions: z
    .array(
      z
        .object({
          q: text,
          options: z.array(text).min(2).max(4),
          answer: z.number().int().nonnegative(),
          why: text,
        })
        .superRefine((x, ctx) => {
          if (x.answer >= x.options.length) {
            ctx.addIssue({ code: "custom", message: "answer must be an index into options", path: ["answer"] });
          }
        }),
    )
    .min(2)
    .max(4),
});

const requestSchema = z.object({
  kind: z.literal("request"),
  title: text,
  task: text,
  method: text,
  path: text,
  methodHint: text,
  pathHint: text,
  headers: z.array(z.object({ name: text, contains: text, hint: text })),
});

const routeSchema = z.object({
  kind: z.literal("route"),
  title: text,
  tasks: z
    .array(
      z.object({
        task: text,
        methods: z.array(text).min(1),
        path: text,
        hint: text,
        why: text.optional(),
      }),
    )
    .min(1)
    .max(5),
});

const jsonSchema = z.object({
  kind: z.literal("json"),
  title: text,
  task: text,
  start: text,
  expect: z.unknown().refine((v) => v !== undefined, { message: "expect is required" }),
});

const sqlSchema = z.object({
  kind: z.literal("sql"),
  title: text,
  intro: text,
  setup: text,
  tasks: z
    .array(z.object({ task: text, answer: text, hint: text, ordered: z.boolean().optional() }))
    .min(1)
    .max(5),
});

const cookieSchema = z.object({
  kind: z.literal("cookie"),
  title: text,
  task: text,
  name: text,
  value: text,
  sameSite: z.array(text).min(1),
});

export type PickSpec = z.infer<typeof pickSchema>;
export type RequestSpec = z.infer<typeof requestSchema>;
export type RouteSpec = z.infer<typeof routeSchema>;
export type JsonSpec = z.infer<typeof jsonSchema>;
export type SqlSpec = z.infer<typeof sqlSchema>;
export type CookieSpec = z.infer<typeof cookieSchema>;
export type TryItSpec = PickSpec | RequestSpec | RouteSpec | JsonSpec | SqlSpec | CookieSpec;

export const tryItSchema: z.ZodType<TryItSpec> = z.discriminatedUnion("kind", [
  pickSchema,
  requestSchema,
  routeSchema,
  jsonSchema,
  sqlSchema,
  cookieSchema,
]);

/** Parses the YAML body of a ```tryit block and validates it. Throws `Error("tryit: ...")`. */
export function parseTryIt(yaml: string): TryItSpec {
  let data: unknown;
  try {
    data = matter("---\n" + yaml + "\n---\n").data;
  } catch (e) {
    throw new Error(`tryit: invalid YAML: ${e instanceof Error ? e.message : String(e)}`);
  }
  const result = tryItSchema.safeParse(data);
  if (!result.success) {
    const msg = result.error.issues
      .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
      .join("; ");
    throw new Error(`tryit: ${msg}`);
  }
  return result.data;
}
