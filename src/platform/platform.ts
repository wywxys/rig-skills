import { existsSync, mkdirSync, rmSync, writeFileSync } from "fs";
import { join, resolve } from "path";
import { copyCacheToTarget, copyCacheToTargetFlat } from "../cache/index.ts";
import { PLATFORM_PATHS, type PlatformName } from "../config/index.ts";
import type { LockEntry } from "../lock/index.ts";

export interface PlatformAdapter {
  name: PlatformName;
  skillsDir(cwd: string): string;
  clean(cwd: string): void;
  sync(cwd: string, skills: LockEntry[]): void;
}

function createAdapter(platform: PlatformName): PlatformAdapter {
  return {
    name: platform,
    skillsDir(cwd: string): string {
      return resolve(cwd, PLATFORM_PATHS[platform]);
    },
    clean(cwd: string): void {
      const dir = this.skillsDir(cwd);
      if (existsSync(dir)) {
        rmSync(dir, { recursive: true, force: true });
      }
    },
    sync(cwd: string, skills: LockEntry[]): void {
      const dir = this.skillsDir(cwd);
      // Idempotent: clean then rebuild
      if (existsSync(dir)) {
        rmSync(dir, { recursive: true, force: true });
      }
      mkdirSync(dir, { recursive: true });

      const isCursor = platform === "cursor";

      for (const skill of skills) {
        if (isCursor) {
          // Cursor expects flat .md files: .cursor/rules/<skillFolder>.md
          const flatName = `${skill.skill_folder}.md`;
          copyCacheToTargetFlat(skill.repo, skill.skill_folder, dir, flatName);
        } else {
          // Other platforms: .platform/skills/<skillFolder>/SKILL.md
          const skillDir = join(dir, skill.skill_folder);
          copyCacheToTarget(skill.repo, skill.skill_folder, skillDir);
        }
      }
    },
  };
}

const adapters: Map<PlatformName, PlatformAdapter> = new Map();

export function getPlatformAdapter(platform: PlatformName): PlatformAdapter {
  let adapter = adapters.get(platform);
  if (!adapter) {
    adapter = createAdapter(platform);
    adapters.set(platform, adapter);
  }
  return adapter;
}

export function syncToPlatforms(
  cwd: string,
  platforms: string[],
  skills: LockEntry[]
): void {
  for (const platform of platforms) {
    const adapter = getPlatformAdapter(platform as PlatformName);
    adapter.sync(cwd, skills);
  }
}

export function cleanPlatforms(cwd: string, platforms: string[]): void {
  for (const platform of platforms) {
    const adapter = getPlatformAdapter(platform as PlatformName);
    adapter.clean(cwd);
  }
}

/**
 * Inject a built-in skill (like the rig SKILL.md) directly into platform dirs.
 * Works for all platform types including Cursor flat-file.
 */
export function injectBuiltinSkill(
  cwd: string,
  platforms: string[],
  skillName: string,
  content: string
): void {
  for (const platform of platforms) {
    const adapter = getPlatformAdapter(platform as PlatformName);
    const dir = adapter.skillsDir(cwd);
    mkdirSync(dir, { recursive: true });

    if (platform === "cursor") {
      writeFileSync(join(dir, `${skillName}.md`), content, "utf-8");
    } else {
      const skillDir = join(dir, skillName);
      mkdirSync(skillDir, { recursive: true });
      writeFileSync(join(skillDir, "SKILL.md"), content, "utf-8");
    }
  }
}

/**
 * Check if a built-in skill exists in a platform dir.
 */
export function hasBuiltinSkill(
  cwd: string,
  platform: string,
  skillName: string
): boolean {
  const adapter = getPlatformAdapter(platform as PlatformName);
  const dir = adapter.skillsDir(cwd);

  if (platform === "cursor") {
    return existsSync(join(dir, `${skillName}.md`));
  }
  return existsSync(join(dir, skillName, "SKILL.md"));
}
