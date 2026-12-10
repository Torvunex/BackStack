import { z } from "zod";

export const GOALS = ["job", "school", "own-app", "curious", "other"] as const;
export const EXPERIENCE = ["none", "little", "programs", "built-app"] as const;
export const WEEKLY_TIME = ["1h", "2-4h", "5h+"] as const;
export const START_CHOICES = ["first", "skip", "look", "continue"] as const;

export type Goal = (typeof GOALS)[number];
export type Experience = (typeof EXPERIENCE)[number];
export type WeeklyTime = (typeof WEEKLY_TIME)[number];
export type StartChoice = (typeof START_CHOICES)[number];

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const passwordSchema = z.string().min(10).max(128);

export const onboardingPutSchema = z
  .object({
    status: z.enum(["completed", "skipped"]),
    goal: z.enum(GOALS).optional(),
    goalOther: z.string().trim().max(200).optional(),
    experience: z.enum(EXPERIENCE).optional(),
    weeklyTime: z.enum(WEEKLY_TIME).optional(),
    startChoice: z.enum(START_CHOICES).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.status === "completed") {
      for (const key of ["goal", "experience", "weeklyTime"] as const) {
        if (v[key] === undefined) ctx.addIssue({ code: "custom", path: [key], message: "Required when completed" });
      }
    }
    if (v.goalOther !== undefined && v.goal !== "other") {
      ctx.addIssue({ code: "custom", path: ["goalOther"], message: 'Only allowed when goal is "other"' });
    }
  });

export type OnboardingPut = z.infer<typeof onboardingPutSchema>;

export const skipsPutSchema = z.object({
  scope: z.enum(["foundation", "track"]).default("foundation"),
  slugs: z.array(z.string().regex(SLUG_RE)).max(100),
});

export const forgotSchema = z.object({ email: z.string().trim().email().max(254) });

export const resetSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});
