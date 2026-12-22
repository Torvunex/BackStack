/** Which version of the Node track's code a learner reads. */
export type CodeFlavor = "ts" | "js";

/** Cookie holding the choice, so the server renders the right version and nothing flips after load. */
export const FLAVOR_COOKIE = "bs_code";

/** TypeScript (the lessons' own language) unless the cookie says JavaScript. */
export function parseFlavor(value: string | undefined): CodeFlavor {
  return value === "js" ? "js" : "ts";
}
