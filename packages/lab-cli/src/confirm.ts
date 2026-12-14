import readline from "node:readline";

/** The answer typed, or null when the input ended (Ctrl+D, a closed pipe) with no answer. */
export type Ask = (question: string) => Promise<string | null>;

/** Thrown by an Ask when the learner pressed Ctrl+C at the question. */
export class Interrupted extends Error {
  constructor() {
    super("interrupted");
    this.name = "Interrupted";
  }
}

export const askOnTerminal: Ask = (question) =>
  new Promise((resolve, reject) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let done = false;
    rl.question(question, (answer) => {
      done = true;
      rl.close();
      resolve(answer);
    });
    rl.once("SIGINT", () => {
      done = true;
      rl.close();
      reject(new Interrupted());
    });
    rl.once("close", () => {
      if (!done) resolve(null);
    });
  });

/** Only a typed answer counts. An empty typed line is the default; no answer at all (null) is a no. */
export const isYes = (answer: string | null, emptyMeansYes = false): boolean => {
  if (answer === null) return false;
  const a = answer.trim().toLowerCase();
  return a === "" ? emptyMeansYes : a === "y" || a === "yes";
};
