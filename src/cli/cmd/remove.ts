import * as p from "@clack/prompts";
import chalk from "chalk";
import { parseRepoRef } from "../../context/index.ts";
import { loadRigToml, writeRigToml } from "../../toml/index.ts";
import * as log from "../../util/log.ts";
import { syncCommand } from "./sync.ts";

export async function removeCommand(cwd: string, skillArg: string): Promise<void> {
  let config;
  try {
    config = loadRigToml(cwd);
  } catch {
    log.error("No rig.toml found. Run " + chalk.cyan("rig init") + " first.");
    process.exit(1);
  }

  // Parse the argument as a repo ref
  const targetRef = parseRepoRef(skillArg);
  const targetRepo = `${targetRef.owner}/${targetRef.repo}`;

  // Find and remove matching entries from requires
  const before = config.skills.requires.length;
  config.skills.requires = config.skills.requires.filter((r) => {
    const ref = parseRepoRef(r);
    const entryRepo = `${ref.owner}/${ref.repo}`;

    if (targetRef.skill) {
      // Remove specific skill: match repo + skill
      return !(entryRepo === targetRepo && ref.skill === targetRef.skill);
    }
    // Remove whole repo: match repo
    return entryRepo !== targetRepo;
  });

  // Also remove from enable_if_exists rules that reference this
  if (config.skills.rules?.enable_if_exists) {
    config.skills.rules.enable_if_exists = config.skills.rules.enable_if_exists.filter(
      (r) => !r.skill.includes(targetRepo)
    );
  }

  if (config.skills.requires.length === before) {
    log.warn(`${skillArg} not found in rig.toml`);
    return;
  }

  writeRigToml(cwd, config);
  log.success(`Removed ${chalk.cyan(skillArg)} from rig.toml`);

  // Offer to auto-sync to clean up platform directories
  const shouldSync = await p.confirm({
    message: "Run rig sync now to update platform directories?",
    initialValue: true,
  });

  if (!p.isCancel(shouldSync) && shouldSync) {
    console.log();
    await syncCommand(cwd);
  } else {
    log.info("Run " + chalk.cyan("rig sync") + " to update platform directories.");
  }
}
