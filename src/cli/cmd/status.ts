import chalk from "chalk";
import { existsSync } from "fs";
import { resolve } from "path";
import { evaluateContextRules } from "../../context/index.ts";
import { loadRigLock } from "../../lock/index.ts";
import { detectCurrentPlatform, formatPlatformName } from "../../platform/index.ts";
import { loadRigToml } from "../../toml/index.ts";
import * as log from "../../util/log.ts";

export async function statusCommand(cwd: string): Promise<void> {
  let config;
  try {
    config = loadRigToml(cwd);
  } catch {
    log.error("No rig.toml found. Run " + chalk.cyan("rig init") + " first.");
    process.exit(1);
  }

  const lock = loadRigLock(cwd);
  const contextResult = evaluateContextRules(cwd, config);
  const detectedPlatform = detectCurrentPlatform(cwd);

  log.heading(`Project: ${config.project.name}`);

  if (config.project.description) {
    console.log(chalk.dim(`  ${config.project.description}`));
    console.log();
  }

  // Detected platform
  console.log(chalk.bold("  Agent Platform:"));
  log.bullet(
    detectedPlatform !== "unknown"
      ? chalk.green(`${formatPlatformName(detectedPlatform)} (detected)`)
      : chalk.dim("None detected")
  );
  console.log();

  // Platforms
  console.log(chalk.bold("  Target Platforms:"));
  for (const platform of config.platforms.targets) {
    log.bullet(chalk.cyan(platform));
  }
  console.log();

  // Active skills
  console.log(chalk.bold("  Active Skills:"));
  if (lock.skills.length === 0 && contextResult.activated.length === 0) {
    log.bullet(chalk.dim("No skills installed. Run rig add or rig sync."));
  } else if (lock.skills.length > 0) {
    for (const entry of lock.skills) {
      log.bullet(
        `${chalk.green("●")} ${chalk.cyan(entry.repo)}/${chalk.dim(entry.skill_folder)} ${chalk.dim(`[${entry.activated_by}]`)}`
      );
    }
  } else {
    for (const decision of contextResult.activated) {
      log.bullet(
        `${chalk.yellow("○")} ${chalk.cyan(decision.skill)} ${chalk.dim(`[${decision.activated_by}]`)} ${chalk.dim("(not synced)")}`
      );
    }
  }
  console.log();

  // Disabled
  if (contextResult.disabled.length > 0) {
    console.log(chalk.bold("  Disabled:"));
    for (const d of contextResult.disabled) {
      log.bullet(`${chalk.red("○")} ${chalk.dim(d)}`);
    }
    console.log();
  }

  // Conditional rules
  if (
    config.skills.rules?.enable_if_exists &&
    config.skills.rules.enable_if_exists.length > 0
  ) {
    console.log(chalk.bold("  Conditional Rules:"));
    for (const rule of config.skills.rules.enable_if_exists) {
      const ruleExists = existsSync(resolve(cwd, rule.file));
      const icon = ruleExists ? chalk.green("✔") : chalk.dim("○");
      log.bullet(
        `${icon} ${chalk.dim("if")} ${chalk.yellow(rule.file)} ${chalk.dim("→")} ${chalk.cyan(rule.skill)}`
      );
    }
    console.log();
  }
}
