import * as p from "@clack/prompts";
import chalk from "chalk";
import {
    cleanUnreferencedCache,
    formatSize,
    listCacheEntries,
} from "../../cache/index.ts";
import { loadRigLock } from "../../lock/index.ts";
import { findRigToml } from "../../toml/index.ts";
import * as log from "../../util/log.ts";

export async function cacheListCommand(): Promise<void> {
  log.heading("rig cache");

  const entries = listCacheEntries();

  if (entries.length === 0) {
    log.info("Cache is empty.");
    return;
  }

  let totalSize = 0;
  console.log(
    `  ${chalk.bold(String(entries.length))} cached skill${entries.length !== 1 ? "s" : ""}:`
  );
  console.log();

  for (const entry of entries) {
    totalSize += entry.size;
    console.log(
      `  ${chalk.cyan(entry.repo)}/${chalk.dim(entry.skillFolder)} ${chalk.dim(formatSize(entry.size))}`
    );
  }

  console.log();
  log.info(`Total cache size: ${chalk.bold(formatSize(totalSize))}`);
}

export async function cacheCleanCommand(cwd: string): Promise<void> {
  log.heading("rig cache clean");

  const entries = listCacheEntries();
  if (entries.length === 0) {
    log.success("Cache is already empty.");
    return;
  }

  // Safety check: warn if no rig.toml/rig.lock found (would delete everything)
  const tomlPath = findRigToml(cwd);
  const lock = loadRigLock(cwd);

  if (!tomlPath || lock.skills.length === 0) {
    log.warn(
      `No rig.lock found or lockfile is empty. This would delete all ${chalk.bold(String(entries.length))} cached entries.`
    );
    const confirm = await p.confirm({
      message: "Delete all cache entries?",
      initialValue: false,
    });
    if (p.isCancel(confirm) || !confirm) {
      p.cancel("Aborted.");
      return;
    }
  }

  const referencedKeys = new Set(
    lock.skills.map(
      (s) => `${s.repo.replaceAll("/", "__")}/${s.skill_folder}`
    )
  );

  const cleaned = cleanUnreferencedCache(referencedKeys);

  if (cleaned === 0) {
    log.success("Cache is clean. No unreferenced entries found.");
  } else {
    log.success(
      `Cleaned ${chalk.bold(String(cleaned))} unreferenced cache ${cleaned !== 1 ? "entries" : "entry"}.`
    );
  }
}
