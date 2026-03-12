import chalk from "chalk";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { addCommand } from "./cmd/add.ts";
import { cacheCleanCommand, cacheListCommand } from "./cmd/cache.ts";
import { doctorCommand } from "./cmd/doctor.ts";
import { initCommand } from "./cmd/init.ts";
import { removeCommand } from "./cmd/remove.ts";
import { searchCommand } from "./cmd/search.ts";
import { statusCommand } from "./cmd/status.ts";
import { suggestCommand } from "./cmd/suggest.ts";
import { syncCommand } from "./cmd/sync.ts";

const LOGO = `
  ${chalk.bold.cyan("Rig")} ${chalk.dim("— Agent Skills Package Manager")}
`;

export async function run(argv: string[]): Promise<void> {
  const cli = yargs(hideBin(argv))
    .scriptName("rig")
    .usage(LOGO + "\n  Usage: $0 <command> [options]")
    .command(
      "init",
      "Initialize a new rig.toml for the current project",
      (yargs) => yargs,
      async () => {
        await initCommand(process.cwd());
      }
    )
    .command(
      "add <skill>",
      "Add a skill repo to rig.toml (e.g., vercel-labs/agent-skills)",
      (yargs) =>
        yargs
          .positional("skill", {
            describe: "Skill repo (e.g., vercel-labs/agent-skills, anthropics/skills:pdf)",
            type: "string",
            demandOption: true,
          })
          .option("all", {
            describe: "Install all skills from the repo without prompting",
            type: "boolean",
            default: false,
          }),
      async (args) => {
        await addCommand(process.cwd(), args.skill as string, { all: args.all });
      }
    )
    .command(
      "remove <skill>",
      "Remove a skill repo from rig.toml",
      (yargs) =>
        yargs.positional("skill", {
          describe: "Skill repo to remove (e.g., vercel-labs/agent-skills)",
          type: "string",
          demandOption: true,
        }),
      async (args) => {
        await removeCommand(process.cwd(), args.skill as string);
      }
    )
    .command(
      "sync",
      "Sync skills to all platform directories",
      (yargs) =>
        yargs.option("force", {
          alias: "f",
          describe: "Force re-download all skills (skip cache)",
          type: "boolean",
          default: false,
        }),
      async (args) => {
        await syncCommand(process.cwd(), { force: args.force });
      }
    )
    .command(
      "status",
      "Show current project skill status",
      (yargs) => yargs,
      async () => {
        await statusCommand(process.cwd());
      }
    )
    .command(
      "suggest",
      "Suggest skills based on project context",
      (yargs) => yargs,
      async () => {
        await suggestCommand(process.cwd());
      }
    )
    .command(
      "search <query>",
      "Search for skills in the registry",
      (yargs) =>
        yargs.positional("query", {
          describe: "Search query",
          type: "string",
          demandOption: true,
        }),
      async (args) => {
        await searchCommand(args.query as string);
      }
    )
    .command(
      "doctor",
      "Diagnose the project's Rig configuration",
      (yargs) => yargs,
      async () => {
        await doctorCommand(process.cwd());
      }
    )
    .command("cache", "Manage the global skill cache", (yargs) =>
      yargs
        .command(
          "list",
          "List all cached skills",
          (yargs) => yargs,
          async () => {
            await cacheListCommand();
          }
        )
        .command(
          "clean",
          "Remove unreferenced cache entries",
          (yargs) => yargs,
          async () => {
            await cacheCleanCommand(process.cwd());
          }
        )
        .demandCommand(1, "Please specify a cache sub-command: list, clean")
    )
    .demandCommand(1, "Please specify a command. Use --help for available commands.")
    .alias("h", "help")
    .alias("v", "version")
    .version("0.1.0")
    .strict()
    .fail((msg, err) => {
      if (err) {
        console.error(chalk.red("Error:"), err.message);
      } else if (msg) {
        console.error(chalk.red("Error:"), msg);
      }
      process.exit(1);
    });

  await cli.parse();
}
