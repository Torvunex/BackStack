import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type LabConfig = { token?: string; apiUrl?: string; erasedOk: string[] };

export function defaultConfigDir(): string {
  return path.join(os.homedir(), ".backstack-lab");
}

export function readConfig(configDir: string): LabConfig {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(configDir, "config.json"), "utf8")) as Partial<LabConfig>;
    return {
      ...(typeof raw.token === "string" ? { token: raw.token } : {}),
      ...(typeof raw.apiUrl === "string" ? { apiUrl: raw.apiUrl } : {}),
      erasedOk: Array.isArray(raw.erasedOk) ? raw.erasedOk.filter((k): k is string => typeof k === "string") : [],
    };
  } catch {
    return { erasedOk: [] };
  }
}

/** Written with mode 0600 where the platform supports it. */
export function writeConfig(configDir: string, config: LabConfig): void {
  fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });
  const file = path.join(configDir, "config.json");
  fs.writeFileSync(file, JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    /* not supported here */
  }
}

/** The stored token, only when it was issued by the API we are talking to now. */
export function tokenFor(config: LabConfig, apiBase: string): string | undefined {
  return config.token && config.apiUrl === apiBase ? config.token : undefined;
}

export function update(configDir: string, change: (c: LabConfig) => LabConfig): void {
  writeConfig(configDir, change(readConfig(configDir)));
}
