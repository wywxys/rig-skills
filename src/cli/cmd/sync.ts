import chalk from "chalk";
import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import {
    downloadAndCache,
    getCacheMetadata,
    isCached,
    removeCacheEntry,
} from "../../cache/index.ts";
import { evaluateContextRules, parseRepoRef } from "../../context/index.ts";
import { writeRigLock, type LockEntry } from "../../lock/index.ts";
import { detectCurrentPlatform, formatPlatformName, injectBuiltinSkill, syncToPlatforms } from "../../platform/index.ts";
import { fetchRepoSkills } from "../../registry/index.ts";
import { loadRigToml } from "../../toml/index.ts";
import * as log from "../../util/log.ts";

export async function syncCommand(
  cwd: string,
  opts: { force?: boolean } = {}
): Promise<void> {
  log.heading("rig sync");

  // 1. Load config
  let config;
  try {
    config = loadRigToml(cwd);
  } catch {
    log.error("No rig.toml found. Run " + chalk.cyan("rig init") + " first.");
    process.exit(1);
  }

  const startTime = performance.now();

  // Show detected platform
  const detectedPlatform = detectCurrentPlatform(cwd);
  if (detectedPlatform !== "unknown") {
    log.info(`Detected platform: ${chalk.cyan(formatPlatformName(detectedPlatform))}`);
  }

  if (opts.force) {
    log.info(chalk.yellow("Force mode: re-downloading all skills"));
  }

  // 2. Evaluate context rules
  log.info("Evaluating context rules...");
  const contextResult = evaluateContextRules(cwd, config);

  if (contextResult.disabled.length > 0) {
    log.info(
      `Disabled: ${contextResult.disabled.map((d) => chalk.dim(d)).join(", ")}`
    );
  }

  // 3. Resolve skills from repos (via skills.sh CLI or GitHub API)
  log.info("Resolving skills...");
  const lockEntries: LockEntry[] = [];
  let skippedCount = 0;
  let failedCount = 0;

  for (const decision of contextResult.activated) {
    const ref = parseRepoRef(decision.skill);
    const ownerRepo = `${ref.owner}/${ref.repo}`;

    try {
      // Fetch available skills from the repo
      const repoSkills = await fetchRepoSkills(ref.owner, ref.repo, ref.ref);

      // Filter to specific skill if colon notation used
      const targetSkills = ref.skill
        ? repoSkills.filter((s) => s.name === ref.skill)
        : repoSkills;

      if (targetSkills.length === 0 && ref.skill) {
        log.warn(`Skill "${ref.skill}" not found in ${ownerRepo}. Skipping.`);
        skippedCount++;
        continue;
      }

      for (const skill of targetSkills) {
        // Force mode: remove existing cache entry to re-download
        if (opts.force && isCached(ownerRepo, skill.name)) {
          removeCacheEntry(ownerRepo, skill.name);
        }

        // Ensure cached
        if (!isCached(ownerRepo, skill.name)) {
          try {
            await downloadAndCache(ownerRepo, skill.name, skill.downloadUrl);
            log.success(
              `Downloaded ${chalk.cyan(ownerRepo)}/${chalk.dim(skill.name)}`
            );
          } catch (err: any) {
            log.error(
              `Failed to download ${skill.name} from ${ownerRepo}: ${err.message}`
            );
            failedCount++;
            continue;
          }
        }

        const meta = getCacheMetadata(ownerRepo, skill.name);

        lockEntries.push({
          name: skill.frontmatterName || skill.name,
          repo: ownerRepo,
          skill_folder: skill.name,
          version: ref.ref,
          hash: meta?.hash ?? "",
          source: skill.downloadUrl,
          activated_by: decision.activated_by,
        });
      }
    } catch (err: any) {
      log.warn(`Could not fetch skills from ${ownerRepo}: ${err.message}`);
      failedCount++;
    }
  }

  // 4. Write lockfile
  writeRigLock(cwd, { skills: lockEntries });
  log.success("Updated rig.lock");

  // 5. Sync to platforms
  const platforms = config.platforms.targets;
  log.info(`Syncing to ${platforms.map((p) => chalk.cyan(p)).join(", ")}...`);
  syncToPlatforms(cwd, platforms, lockEntries);

  // 6. Inject built-in rig skill
  try {
    const __dirname = dirname(fileURLToPath(import.meta.url));
    const builtinPath = resolve(__dirname, "../../../assets/SKILL.md");
    const builtinContent = readFileSync(builtinPath, "utf-8");
    injectBuiltinSkill(cwd, platforms, "rig", builtinContent);
    log.success("Injected built-in rig skill");
  } catch {
    // Non-fatal: built-in skill might not exist during development
  }

  const elapsed = ((performance.now() - startTime) / 1000).toFixed(2);

  // Summary
  console.log();
  if (skippedCount > 0 || failedCount > 0) {
    const parts: string[] = [];
    parts.push(`Synced ${chalk.bold(String(lockEntries.length))} skill${lockEntries.length !== 1 ? "s" : ""} to ${chalk.bold(String(platforms.length))} platform${platforms.length !== 1 ? "s" : ""}`);
    if (skippedCount > 0) parts.push(chalk.yellow(`${skippedCount} skipped`));
    if (failedCount > 0) parts.push(chalk.red(`${failedCount} failed`));
    log.warn(`${parts.join(", ")} ${chalk.dim(`(${elapsed}s)`)}`);
  } else {
    log.success(
      `Synced ${chalk.bold(String(lockEntries.length))} skill${lockEntries.length !== 1 ? "s" : ""} to ${chalk.bold(String(platforms.length))} platform${platforms.length !== 1 ? "s" : ""} ${chalk.dim(`(${elapsed}s)`)}`
    );
  }

  for (const entry of lockEntries) {
    log.bullet(
      `${chalk.cyan(entry.repo)}/${chalk.dim(entry.skill_folder)} ${chalk.dim(`[${entry.activated_by}]`)}`
    );
  }
}
