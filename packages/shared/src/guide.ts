import { z } from "zod";

/** In the order the Guides page shows them. */
export const GUIDE_GROUPS = ["basics", "users", "data", "product"] as const;
export type GuideGroup = (typeof GUIDE_GROUPS)[number];

export const guideMetaSchema = z.object({
  slug: z.string().min(1),
  title: z.object({ en: z.string().min(1) }),
  summary: z.string().min(1),
  group: z.enum(GUIDE_GROUPS),
  /** Order within the group. */
  order: z.number().int().min(1),
  /** Lessons that teach it properly, as `track/<slug>` or `foundation/<slug>`. */
  related: z.array(z.string().regex(/^(track|foundation)\/[a-z0-9-]+$/)),
});

export type GuideMeta = z.infer<typeof guideMetaSchema>;
