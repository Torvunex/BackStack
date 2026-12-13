import type { Challenge } from "../schema.ts";
import { healthCheck } from "./01-health-check.ts";
import { echoJson } from "./02-echo-json.ts";
import { validateInput } from "./03-validate-input.ts";
import { todoCrud } from "./04-todo-crud.ts";

/** In lesson order. */
export const challenges: Challenge[] = [healthCheck, echoJson, validateInput, todoCrud];

export function getChallenge(slug: string): Challenge | undefined {
  return challenges.find((c) => c.slug === slug);
}
