export type Vars = Record<string, string>;

const TOKEN = /\{\{(\w+)\}\}/g;

/** A random lowercase string of 8 characters, one per run, for unique emails. */
export function newRandomToken(): string {
  let out = "";
  for (let i = 0; i < 8; i++) out += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  return out;
}

/** Replace {{name}} in a string. Throws when nothing saved that name. With `encode`, saved values are made safe for a URL (a cursor can hold + or /). */
export function fillString(text: string, vars: Vars, encode = false): string {
  return text.replace(TOKEN, (_m, name: string) => {
    const v = vars[name];
    if (v === undefined) throw new Error(`nothing saved "${name}" yet`);
    return encode ? encodeURIComponent(v) : v;
  });
}

/** Replace {{name}} in every string leaf of a JSON-like value. */
export function fillValue(value: unknown, vars: Vars): unknown {
  if (typeof value === "string") return fillString(value, vars);
  if (Array.isArray(value)) return value.map((v) => fillValue(v, vars));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillValue(v, vars)]));
  }
  return value;
}
