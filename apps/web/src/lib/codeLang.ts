/** Which language the "In real code" boxes show. */
export type CodeLang = "node" | "python";

export const CODE_LANG_KEY = "bs_code_lang";

/** "node" unless storage holds "python". Missing or blocked storage (private mode can throw) gives "node". */
export function readCodeLang(storage: Pick<Storage, "getItem"> | null): CodeLang {
  try {
    return storage?.getItem(CODE_LANG_KEY) === "python" ? "python" : "node";
  } catch {
    return "node";
  }
}

/** Saves the choice; never throws, so a blocked storage only loses the memory, not the switch. */
export function writeCodeLang(storage: Pick<Storage, "setItem"> | null, lang: CodeLang): void {
  try {
    storage?.setItem(CODE_LANG_KEY, lang);
  } catch {
    // Storage blocked or full: the choice still applies for this page view.
  }
}
