import { challenges } from "@backstack/challenges";

export interface PanelPass {
  challenge: string;
  version: number;
  passedAt: string;
}

export interface PanelRow {
  slug: string;
  title: string;
  /** ISO time of the learner's pass, or null if not passed yet. */
  passedAt: string | null;
}

/** Every challenge in lesson order with the learner's pass time; passes for unknown challenges are ignored. */
export function panelRows(passes: PanelPass[]): PanelRow[] {
  const at = new Map(passes.map((p) => [p.challenge, p.passedAt]));
  return challenges.map((c) => ({ slug: c.slug, title: c.title, passedAt: at.get(c.slug) ?? null }));
}
