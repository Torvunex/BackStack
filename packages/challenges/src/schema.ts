import { z } from "zod";

const bodyCheckSchema = z.union([
  z.object({ path: z.string(), equals: z.unknown() }).strict(),
  z
    .object({ path: z.string(), type: z.enum(["string", "number", "boolean", "array", "object", "null"]) })
    .strict(),
  z.object({ path: z.string(), length: z.number().int().min(0) }).strict(),
  z.object({ path: z.string(), pluck: z.string(), equals: z.array(z.unknown()) }).strict(),
]);

const httpStepSchema = z
  .object({
    kind: z.literal("http"),
    name: z.string().min(1),
    request: z.object({
      method: z.string().min(1),
      path: z.string().min(1),
      headers: z.record(z.string(), z.string()).optional(),
      body: z.unknown().optional(),
      rawBody: z.string().optional(),
    }),
    expect: z.object({
      status: z.union([z.number().int(), z.array(z.number().int()).min(1)]),
      body: z.array(bodyCheckSchema).optional(),
      emptyBody: z.literal(true).optional(),
    }),
    save: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const sqlStepSchema = z
  .object({
    kind: z.literal("sql"),
    name: z.string().min(1),
    sql: z.string().min(1),
    params: z.array(z.string()).optional(),
    expectRows: z.number().int().min(0).optional(),
    failMessage: z.string().min(1).optional(),
  })
  .strict();

const stepSchema = z.discriminatedUnion("kind", [httpStepSchema, sqlStepSchema]);

export const challengeSchema = z
  .object({
    slug: z.string().min(1),
    version: z.number().int().min(1),
    title: z.string().min(1),
    lesson: z.object({ slug: z.string().min(1), title: z.string().min(1) }),
    help: z.enum(["starter", "hints", "own"]),
    summary: z.string().min(1),
    needsDatabase: z.boolean(),
    setupSql: z.string().min(1).optional(),
    starter: z.object({ node: z.string().min(1), python: z.string().min(1), go: z.string().min(1) }).optional(),
    hints: z.array(z.string().min(1)).min(2).max(3).optional(),
    steps: z.array(stepSchema).min(1),
  })
  .strict()
  .superRefine((ch, ctx) => {
    const need = (ok: boolean, field: string, message: string) => {
      if (!ok) ctx.addIssue({ code: "custom", path: [field], message });
    };
    need((ch.help === "starter") === (ch.starter !== undefined), "starter", "starter is required exactly when help is starter");
    need((ch.help === "hints") === (ch.hints !== undefined), "hints", "hints (2-3) are required exactly when help is hints");
    need(ch.needsDatabase === (ch.setupSql !== undefined), "setupSql", "setupSql is required exactly when needsDatabase is true");
  });

export type Challenge = z.infer<typeof challengeSchema>;
export type Step = Challenge["steps"][number];
export type BodyCheck = NonNullable<Extract<Step, { kind: "http" }>["expect"]["body"]>[number];
