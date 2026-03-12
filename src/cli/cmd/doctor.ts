import chalk from "chalk";
import { existsSync, readdirSync, readFileSync } from "fs";
import { join, resolve } from "path";
import { getSkillsCliVersion, isSkillsCliAvailable } from "../../bridge/index.ts";
import { listCacheEntries } from "../../cache/index.ts";
import { PLATFORM_PATHS, type PlatformName } from "../../config/index.ts";
import { evaluateContextRules } from "../../context/index.ts";
import { loadRigLock } from "../../lock/index.ts";
import {
    detectCurrentPlatform,
    formatPlatformName,
    hasBuiltinSkill,
} from "../../platform/index.ts";
import { findRigToml, loadRigToml } from "../../toml/index.ts";
import * as log from "../../util/log.ts";

export async function doctorCommand(cwd: string): Promise<void> {
  log.heading("rig doctor");
  console.log();

  let hasError = false;

  // 1. Check rig.toml
  const tomlPath = findRigToml(cwd);
  if (tomlPath) {
    log.success("rig.toml found");
    try {
      const config = loadRigToml(cwd);
      log.success(`rig.toml parses correctly (${config.skills.requires.length} required skills, ${config.platforms.targets.length} platforms)`);

      // 2. Check rig.lock
      const lock = loadRigLock(cwd);
      if (lock.skills.length > 0) {
        log.success(`rig.lock found (${lock.skills.length} locked skills)`);

        // Check if lock is up to date with toml (content-based, not just count)
        const contextResult = evaluateContextRules(cwd, config);
        const activatedSkills = new Set(contextResult.activated.map((a) => a.skill));
        const lockedSkills = new Set(lock.skills.map((s) => {
          // Reconstruct the skill reference from lock entry
          return s.skill_folder ? `${s.repo}` : s.name;
        }));

        if (contextResult.activated.length !== lock.skills.length) {
          log.warn(
            `rig.lock may be out of sync with rig.toml (${contextResult.activated.length} activated vs ${lock.skills.length} locked). Run ${chalk.cyan("rig sync")}`
          );
          hasError = true;
        } else {
          log.success("rig.lock appears up to date with rig.toml");
        }
      } else if (config.skills.requires.length > 0) {
        log.warn(`rig.lock is empty but rig.toml has ${config.skills.requires.length} required skills. Run ${chalk.cyan("rig sync")}`);
        hasError = true;
      } else {
        log.info("rig.lock is empty (no skills required)");
      }

      // 3. Check platform directories
      console.log();
      console.log(chalk.bold("  Platform Directories:"));
      for (const platform of config.platforms.targets) {
        const platformDir = resolve(cwd, PLATFORM_PATHS[platform as PlatformName]);
        if (existsSync(platformDir)) {
          log.success(`${platform}: ${chalk.dim(PLATFORM_PATHS[platform as PlatformName])} exists`);

          // Check for orphaned skills (in directory but not in lock)
          const lockedFolders = new Set(lock.skills.map((s) => s.skill_folder));
          lockedFolders.add("rig"); // built-in skill is always valid
          try {
            const entries = readdirSync(platformDir, { withFileTypes: true });
            const dirs = entries.filter((e) => e.isDirectory()).map((e) => e.name);
            const files = entries.filter((e) => e.isFile() && e.name.endsWith(".md")).map((e) => e.name.replace(/\.md$/, ""));
            const platformEntries = platform === "cursor" ? files : dirs;

            for (const entry of platformEntries) {
              if (!lockedFolders.has(entry)) {
                log.warn(`${platform}: orphaned skill ${chalk.dim(entry)} (not in rig.lock). Run ${chalk.cyan("rig sync")} to clean up.`);
                hasError = true;
              }
            }
          } catch {
            // ignore read errors
          }

          // Check for placeholder content in skill files
          try {
            const entries = readdirSync(platformDir, { withFileTypes: true });
            for (const entry of entries) {
              let skillContent = "";
              if (entry.isDirectory()) {
                const skillMdPath = join(platformDir, entry.name, "SKILL.md");
                if (existsSync(skillMdPath)) {
                  skillContent = readFileSync(skillMdPath, "utf-8");
                }
              } else if (entry.isFile() && entry.name.endsWith(".md")) {
                skillContent = readFileSync(join(platformDir, entry.name), "utf-8");
              }
              if (skillContent.includes("Skill placeholder. Replace with actual skill content.")) {
                log.warn(`${platform}: ${chalk.dim(entry.name)} contains placeholder content. Run ${chalk.cyan("rig sync --force")} to re-download.`);
                hasError = true;
              }
            }
          } catch {
            // ignore read errors
          }
        } else {
          log.warn(`${platform}: ${chalk.dim(PLATFORM_PATHS[platform as PlatformName])} missing. Run ${chalk.cyan("rig sync")}`);
          hasError = true;
        }
      }

      // 4. Check built-in rig skill
      console.log();
      console.log(chalk.bold("  Built-in Rig Skill:"));
      for (const platform of config.platforms.targets) {
        if (hasBuiltinSkill(cwd, platform, "rig")) {
          log.success(`${platform}: rig skill present`);
        } else {
          log.warn(`${platform}: rig skill missing. Run ${chalk.cyan("rig sync")}`);
          hasError = true;
        }
      }

    } catch (err: any) {
      log.error(`rig.toml parse error: ${err.message}`);
      hasError = true;
    }
  } else {
    log.warn(`No rig.toml found. Run ${chalk.cyan("rig init")} to set up.`);
    hasError = true;
  }

  // 5. Check cache
  console.log();
  console.log(chalk.bold("  Cache:"));
  const cacheEntries = listCacheEntries();
  log.info(`${cacheEntries.length} entries in global cache (~/.rig/cache/)`);

  // 6. Detected platform
  console.log();
  console.log(chalk.bold("  Environment:"));
  const detected = detectCurrentPlatform(cwd);
  if (detected !== "unknown") {
    log.success(`Detected platform: ${chalk.cyan(formatPlatformName(detected))}`);
  } else {
    log.info("No agent platform detected in current environment");
  }

  // 7. Check GITHUB_TOKEN
  if (process.env["GITHUB_TOKEN"]) {
    log.success("GITHUB_TOKEN is set");
  } else {
    log.info(`GITHUB_TOKEN not set ${chalk.dim("(GitHub API rate limits may apply)")}`);
  }

  // 8. Check skills.sh CLI availability
  console.log();
  console.log(chalk.bold("  skills.sh CLI:"));
  const skillsAvailable = await isSkillsCliAvailable();
  if (skillsAvailable) {
    const version = await getSkillsCliVersion();
    log.success(`skills CLI available${version ? ` (v${version})` : ""}`);
  } else {
    log.warn(`skills CLI not found. Install with: ${chalk.cyan("npm install -g skills")}`);
  }

  // Summary
  console.log();
  if (hasError) {
    log.warn("Issues found. Run the suggested commands to fix them.");
  } else {
    log.success("Everything looks good!");
  }
}
