import chalk from "chalk";
import { findSkills } from "../../bridge/index.ts";
import { searchKnownRepos } from "../../registry/index.ts";
import * as log from "../../util/log.ts";

export async function searchCommand(query: string): Promise<void> {
  log.heading("rig search");

  // 1. Search local known repos first (instant)
  const localResults = searchKnownRepos(query);

  if (localResults.length > 0) {
    console.log(
      `  ${chalk.bold("Known repositories")} matching "${chalk.cyan(query)}":`
    );
    console.log();

    for (const entry of localResults) {
      console.log(`  ${chalk.bold.cyan(entry.repo)}`);
      console.log(`  ${chalk.dim(entry.description)}`);
      if (entry.tags.length > 0) {
        console.log(
          `  ${entry.tags.map((t) => chalk.dim(`#${t}`)).join(" ")}`
        );
      }
      if (entry.installCount) {
        console.log(`  ${chalk.dim(`${entry.installCount.toLocaleString()} installs`)}`);
      }
      console.log(`  ${chalk.dim(`rig add ${entry.repo}`)}`);
      console.log();
    }
  }

  // 2. Search skills.sh registry via CLI (network)
  log.info("Searching skills.sh registry...");
  try {
    const remoteResults = await findSkills(query);
    const localRepoSet = new Set(localResults.map((r) => r.repo));

    // Filter out results already shown from local
    const uniqueRemote = remoteResults.filter(
      (r) => !localRepoSet.has(r.repo)
    );

    if (uniqueRemote.length > 0) {
      console.log();
      console.log(
        `  ${chalk.bold("skills.sh results")} (${chalk.dim(`${uniqueRemote.length} found`)}):`
      );
      console.log();

      for (const result of uniqueRemote.slice(0, 15)) {
        console.log(
          `  ${chalk.bold.cyan(`${result.repo}@${result.skill}`)} ${chalk.dim(`${result.installs.toLocaleString()} installs`)}`
        );
        console.log(`  ${chalk.dim(result.url)}`);
        console.log(`  ${chalk.dim(`rig add ${result.repo}`)}`);
        console.log();
      }
    } else if (localResults.length === 0) {
      log.warn(`No skills found matching "${query}"`);
      log.info(`Browse more skills at ${chalk.cyan("https://skills.sh")}`);
      return;
    }
  } catch {
    if (localResults.length === 0) {
      log.warn(`No skills found matching "${query}" (skills.sh search unavailable)`);
      log.info(`Browse more skills at ${chalk.cyan("https://skills.sh")}`);
      return;
    }
  }

  log.info(`Run ${chalk.cyan("rig add <owner/repo>")} to install skills from a repo.`);
}
