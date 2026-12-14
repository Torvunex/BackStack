import readline from "node:readline";

export type Ask = (question: string) => Promise<string>;

/** Asks one question on the terminal. An ended input (no TTY, Ctrl+D) answers with an empty line. */
export const askOnTerminal: Ask = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    let answered = false;
    rl.question(question, (answer) => {
      answered = true;
      rl.close();
      resolve(answer);
    });
    rl.once("close", () => {
      if (!answered) resolve("");
    });
  });

export const isYes = (answer: string, emptyMeansYes = false): boolean => {
  const a = answer.trim().toLowerCase();
  return a === "" ? emptyMeansYes : a === "y" || a === "yes";
};
