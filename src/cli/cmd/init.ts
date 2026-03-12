import * as p from "@clack/prompts";
import chalk from "chalk";
import { existsSync, readFileSync } from "fs";
import { basename, resolve } from "path";
import { SUPPORTED_PLATFORMS } from "../../config/index.ts";
import { scanProjectContext, suggestSkills } from "../../context/index.ts";
import { formatPlatformName } from "../../platform/index.ts";
import type { EnableIfExistsRule, RigToml } from "../../toml/index.ts";
import { findRigToml, writeRigToml } from "../../toml/index.ts";
import { syncCommand } from "./sync.ts";

export async function initCommand(cwd: string): Promise<void> {
  p.intro(chalk.bold("rig init"));

  // Check if rig.toml already exists
  if (findRigToml(cwd)) {
    const overwrite = await p.confirm({
      message: "rig.toml already exists. Overwrite?",
      initialValue: false,
    });
    if (p.isCancel(overwrite) || !overwrite) {
      p.cancel("Aborted.");
      return;
    }
  }

  // Detect project name
  const dirName = basename(resolve(cwd));
  let projectName = dirName;
  let projectDescription = "";

  // Try to read package.json for better defaults
  const pkgPath = resolve(cwd, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
      if (pkg.name) projectName = pkg.name;
      if (pkg.description) projectDescription = pkg.description;
    } catch {
      // ignore
    }
  }

  // Scan project context
  const detected = scanProjectContext(cwd);

  const s = p.spinner();
  s.start("Scanning project context...");
  await new Promise((r) => setTimeout(r, 300));
  s.stop(
    detected.length > 0
      ? `Detected: ${detected.map((d) => chalk.cyan(d)).join(", ")}`
      : "No specific frameworks detected"
  );

  // Interactive prompts
  const result = await p.group({
    name: () =>
      p.text({
        message: "Project name",
        initialValue: projectName,
        validate: (v) => (!v || v.length === 0 ? "Name is required" : undefined),
      }),
    description: () =>
      p.text({
        message: "Project description (optional)",
        initialValue: projectDescription,
      }),
    platforms: () =>
      p.multiselect({
        message: "Which platforms do you use?",
        options: SUPPORTED_PLATFORMS.map((platform) => ({
          value: platform,
          label: platform,
          hint: formatPlatformName(platform),
        })),
        initialValues: ["claude-code"],
        required: true,
      }),
  });

  if (p.isCancel(result)) {
    p.cancel("Aborted.");
    return;
  }

  // Suggest skills based on context
  const suggestions = suggestSkills(cwd, []);
  let selectedSkills: string[] = [];

  if (suggestions.length > 0) {
    const skillSelection = await p.multiselect({
      message: "Recommended skills based on your project. Select to add:",
      options: suggestions.map((sg) => ({
        value: sg.skill,
        label: sg.skill,
        hint: sg.reason,
      })),
      initialValues: suggestions.map((sg) => sg.skill),
      required: false,
    });

    if (!p.isCancel(skillSelection)) {
      selectedSkills = skillSelection as string[];
    }
  }

  // Build enable_if_exists rules (using owner/repo format)
  const enableRules: EnableIfExistsRule[] = [
    { file: "prisma/schema.prisma", skill: "prisma/prisma-skills" },
    { file: "Dockerfile", skill: "community/docker-skills" },
    { file: "docker-compose.yml", skill: "community/docker-skills" },
  ];

  // Build the config
  const config: RigToml = {
    project: {
      name: result.name as string,
      description: (result.description as string) || undefined,
    },
    skills: {
      requires: selectedSkills,
      rules: {
        enable_if_exists: enableRules,
        disable: [],
      },
    },
    platforms: {
      targets: result.platforms as string[],
    },
  };

  // Write config
  writeRigToml(cwd, config);
  p.log.success("Created rig.toml");

  // Auto-sync after init
  const shouldSync = await p.confirm({
    message: "Run rig sync now to install skills?",
    initialValue: true,
  });

  if (!p.isCancel(shouldSync) && shouldSync) {
    console.log();
    await syncCommand(cwd);
  } else {
    p.log.info("Run " + chalk.cyan("rig sync") + " to install skills and update platform directories.");
  }

  p.outro(chalk.green("Project initialized!"));
}
