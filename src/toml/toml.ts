import { parse as parseToml } from "@iarna/toml";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";
import { PROJECT_CONFIG_FILE } from "../config/index.ts";
import type { EnableIfExistsRule, RigToml } from "./types.ts";

export function findRigToml(cwd: string): string | null {
  const filePath = resolve(cwd, PROJECT_CONFIG_FILE);
  return existsSync(filePath) ? filePath : null;
}

export function loadRigToml(cwd: string): RigToml {
  const filePath = findRigToml(cwd);
  if (!filePath) {
    throw new Error(`No ${PROJECT_CONFIG_FILE} found in ${cwd}`);
  }
  const raw = readFileSync(filePath, "utf-8");
  return parseRigToml(raw);
}

export function parseRigToml(raw: string): RigToml {
  const parsed = parseToml(raw) as any;

  const project = parsed.project ?? { name: "untitled" };
  const skills = parsed.skills ?? { requires: [] };
  const platforms = parsed.platforms ?? { targets: ["claude-code"] };

  const requires: string[] = Array.isArray(skills.requires)
    ? skills.requires
    : [];

  const rules = skills.rules ?? {};
  const enableIfExists: EnableIfExistsRule[] = Array.isArray(
    rules.enable_if_exists
  )
    ? rules.enable_if_exists.map((r: any) => ({
        file: r.file,
        skill: r.skill,
      }))
    : [];

  const disable: string[] = Array.isArray(rules.disable) ? rules.disable : [];

  return {
    project: {
      name: project.name ?? "untitled",
      description: project.description,
    },
    skills: {
      requires,
      rules: {
        enable_if_exists: enableIfExists,
        disable,
      },
    },
    platforms: {
      targets: Array.isArray(platforms.targets)
        ? platforms.targets
        : ["claude-code"],
    },
  };
}

export function writeRigToml(cwd: string, config: RigToml): void {
  const filePath = resolve(cwd, PROJECT_CONFIG_FILE);
  const content = serializeRigToml(config);
  writeFileSync(filePath, content, "utf-8");
}

export function serializeRigToml(config: RigToml): string {
  const lines: string[] = [];

  lines.push("[project]");
  lines.push(`name        = "${config.project.name}"`);
  if (config.project.description) {
    lines.push(`description = "${config.project.description}"`);
  }
  lines.push("");

  lines.push("[skills]");
  lines.push("requires = [");
  for (const req of config.skills.requires) {
    lines.push(`  "${req}",`);
  }
  lines.push("]");
  lines.push("");

  if (config.skills.rules) {
    lines.push("[skills.rules]");

    if (
      config.skills.rules.enable_if_exists &&
      config.skills.rules.enable_if_exists.length > 0
    ) {
      lines.push("enable_if_exists = [");
      for (const rule of config.skills.rules.enable_if_exists) {
        lines.push(
          `  { file = "${rule.file}", skill = "${rule.skill}" },`
        );
      }
      lines.push("]");
    }

    if (config.skills.rules.disable && config.skills.rules.disable.length > 0) {
      lines.push("disable = [");
      for (const d of config.skills.rules.disable) {
        lines.push(`  "${d}",`);
      }
      lines.push("]");
    }
    lines.push("");
  }

  lines.push("[platforms]");
  lines.push(
    `targets = [${config.platforms.targets.map((t) => `"${t}"`).join(", ")}]`
  );
  lines.push("");

  return lines.join("\n");
}
