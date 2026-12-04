import { z } from "zod";

export const lessonMetaSchema = z.object({
  slug: z.string().min(1),
  order: z.number().int().nonnegative(),
  title: z.object({ en: z.string().min(1), bn: z.string().min(1).optional() }),
  summary: z.string(),
  videoId: z.string().min(1).optional(),
  estimatedMinutes: z.number().int().positive(),
});

export type LessonMeta = z.infer<typeof lessonMetaSchema>;
