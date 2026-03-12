import { homedir } from "os";
import { join } from "path";

export const RIG_DIR = join(homedir(), ".rig");
export const CACHE_DIR = join(RIG_DIR, "cache");
export const GLOBAL_CONFIG_PATH = join(RIG_DIR, "config.toml");
export const REGISTRY_INDEX_PATH = join(RIG_DIR, "registry.json");

export const PROJECT_CONFIG_FILE = "rig.toml";
export const PROJECT_LOCK_FILE = "rig.lock";

export const DEFAULT_REGISTRY_URL = "https://registry.skills.sh";

export const SUPPORTED_PLATFORMS = [
  "claude-code",
  "cursor",
  "opencode",
  "codex",
  "windsurf",
  "gemini-cli",
  "goose",
  "roo",
  "github-copilot",
  "cline",
  "kiro",
  "amp",
] as const;

export type PlatformName = (typeof SUPPORTED_PLATFORMS)[number];

export const PLATFORM_PATHS: Record<PlatformName, string> = {
  "claude-code": ".claude/skills",
  cursor: ".cursor/rules",
  opencode: ".opencode/skills",
  codex: ".codex/instructions",
  windsurf: ".windsurf/rules",
  "gemini-cli": ".gemini/skills",
  goose: ".goose/skills",
  roo: ".roo/skills",
  "github-copilot": ".agents/skills",
  cline: ".cline/skills",
  kiro: ".kiro/skills",
  amp: ".amp/skills",
};
