import { parse as parseToml, stringify as stringifyToml } from "@iarna/toml";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { DEFAULT_REGISTRY_URL, GLOBAL_CONFIG_PATH, RIG_DIR } from "./paths.ts";

export interface GlobalConfig {
  registry?: string;
  proxy?: string;
}

export function ensureRigDir(): void {
  if (!existsSync(RIG_DIR)) {
    mkdirSync(RIG_DIR, { recursive: true });
  }
}

export function loadGlobalConfig(): GlobalConfig {
  ensureRigDir();
  if (!existsSync(GLOBAL_CONFIG_PATH)) {
    return { registry: DEFAULT_REGISTRY_URL };
  }
  const raw = readFileSync(GLOBAL_CONFIG_PATH, "utf-8");
  return parseToml(raw) as unknown as GlobalConfig;
}

export function saveGlobalConfig(config: GlobalConfig): void {
  ensureRigDir();
  const content = stringifyToml(config as any);
  writeFileSync(GLOBAL_CONFIG_PATH, content, "utf-8");
}
