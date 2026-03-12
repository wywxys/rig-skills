import chalk from "chalk";
import { scanProjectContext, suggestSkills } from "../../context/index.ts";
import { loadRigToml } from "../../toml/index.ts";
import * as log from "../../util/log.ts";

export async function suggestCommand(cwd: string): Promise<void> {
  let config;
  try {
    config = loadRigToml(cwd);
  } catch {
    log.error("No rig.toml found. Run " + chalk.cyan("rig init") + " first.");
    process.exit(1);
  }

  log.heading("rig suggest");

  // Show detected context
  const detected = scanProjectContext(cwd);
  if (detected.length > 0) {
    console.log(chalk.bold("  Detected:"));
    log.bullet(detected.map((d) => chalk.cyan(d)).join(", "));
    console.log();
  }

  // Get installed skills (repo entries from requires)
  const installedSkills = config.skills.requires;

  // Get suggestions
  const suggestions = suggestSkills(cwd, installedSkills);

  if (suggestions.length === 0) {
    log.success("No additional skills to suggest. You're all set!");
    return;
  }

  console.log(chalk.bold("  Suggested Skills:"));
  console.log();

  for (const suggestion of suggestions) {
    console.log(
      `  ${chalk.cyan("→")} ${chalk.bold(suggestion.skill)}`
    );
    console.log(`    ${chalk.dim(suggestion.reason)}`);
    console.log(`    ${chalk.dim(`rig add ${suggestion.skill}`)}`);
    console.log();
  }

  log.info(
    `Run ${chalk.cyan("rig add <owner/repo>")} to install a suggested skill.`
  );
}
