import { z } from "zod";
import { lessonMetaSchema } from "./lesson.ts";

export const quizQuestionSchema = z
  .object({
    q: z.string().min(1),
    options: z.array(z.string().min(1)).min(2).max(4),
    answer: z.number().int().nonnegative(),
    why: z.string().min(1),
  })
  .refine((x) => x.answer < x.options.length, { message: "answer must be an index into options", path: ["answer"] });

export type QuizQuestion = z.infer<typeof quizQuestionSchema>;

export const trackLessonMetaSchema = lessonMetaSchema.omit({ videoId: true }).extend({
  section: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6), z.literal(7), z.literal(8)]),
  challenges: z.array(z.string().min(1)).optional(),
  quiz: z.array(quizQuestionSchema).min(2).max(4),
});

export type TrackLessonMeta = z.infer<typeof trackLessonMetaSchema>;

export const TRACKS = ["node", "python", "go"] as const;
export type Track = (typeof TRACKS)[number];

/** What the picker offers and the API accepts. A track joins once all its lessons exist. */
export const PICKABLE_TRACKS = ["node", "python", "go"] as const satisfies readonly Track[];

/** Progress slugs for track lessons are `track-<content slug>`; Foundations slugs have no prefix. */
export const TRACK_PREFIX = "track-";

export const trackPutSchema = z.object({ track: z.enum(PICKABLE_TRACKS) });
