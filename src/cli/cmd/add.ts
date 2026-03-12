import * as p from "@clack/prompts";
import chalk from "chalk";
import { downloadAndCache, isCached } from "../../cache/index.ts";
import { parseRepoRef } from "../../context/index.ts";
import { fetchRepoSkills, type SkillInfo } from "../../registry/index.ts";
import { loadRigToml, writeRigToml } from "../../toml/index.ts";
import * as log from "../../util/log.ts";
import { syncCommand } from "./sync.ts";

export async function addCommand(
  cwd: string,
  skillArg: string,
  opts: { all?: boolean } = {}
): Promise<void> {
  const ref = parseRepoRef(skillArg);
  const ownerRepo = `${ref.owner}/${ref.repo}`;

  log.info(`Adding ${chalk.cyan(ownerRepo)}${ref.skill ? `:${chalk.dim(ref.skill)}` : ""}...`);

  // Load existing config
  let config;
  try {
    config = loadRigToml(cwd);
  } catch {
    log.error("No rig.toml found. Run " + chalk.cyan("rig init") + " first.");
    process.exit(1);
  }

  // Check if already added
  const existing = config.skills.requires.find((r) => {
    const parsed = parseRepoRef(r);
    const existingRepo = `${parsed.owner}/${parsed.repo}`;
    if (ref.skill) {
      return existingRepo === ownerRepo && parsed.skill === ref.skill;
    }
    return existingRepo === ownerRepo && !parsed.skill;
  });

  if (existing) {
    log.warn(`${skillArg} is already in rig.toml`);
    return;
  }

  // Fetch available skills from the repo
  let repoSkills: SkillInfo[];
  try {
    const s = p.spinner();
    s.start(`Fetching skills from ${ownerRepo}...`);
    repoSkills = await fetchRepoSkills(ref.owner, ref.repo, ref.ref);
    s.stop(`Found ${repoSkills.length} skill${repoSkills.length !== 1 ? "s" : ""} in ${ownerRepo}`);
  } catch (err: any) {
    log.error(`Could not fetch skills from ${ownerRepo}: ${err.message}`);
    return;
  }

  if (repoSkills.length === 0) {
    log.warn(`No skills found in ${ownerRepo}`);
    return;
  }

  // Determine which skills to install
  let selectedSkills: SkillInfo[];

  if (ref.skill) {
    // Specific skill requested via colon notation
    const match = repoSkills.find((s) => s.name === ref.skill);
    if (!match) {
      log.error(`Skill "${ref.skill}" not found in ${ownerRepo}. Available: ${repoSkills.map((s) => s.name).join(", ")}`);
      return;
    }
    selectedSkills = [match];
  } else if (opts.all || repoSkills.length === 1) {
    // Install all skills (--all flag or single-skill repo)
    selectedSkills = repoSkills;
  } else {
    // Interactive multiselect
    const selection = await p.multiselect({
      message: `${ownerRepo} has ${repoSkills.length} skills. Select which to install:`,
      options: repoSkills.map((s) => ({
        value: s.name,
        label: s.name,
        hint: s.description || undefined,
      })),
      initialValues: repoSkills.map((s) => s.name),
      required: true,
    });

    if (p.isCancel(selection)) {
      p.cancel("Aborted.");
      return;
    }

    const selectedNames = new Set(selection as string[]);
    selectedSkills = repoSkills.filter((s) => selectedNames.has(s.name));
  }

  // Download selected skills to cache
  for (const skill of selectedSkills) {
    if (!isCached(ownerRepo, skill.name)) {
      try {
        await downloadAndCache(ownerRepo, skill.name, skill.downloadUrl);
        log.success(`Downloaded ${chalk.cyan(skill.name)}`);
      } catch (err: any) {
        log.warn(`Could not download ${skill.name}: ${err.message}`);
      }
    } else {
      log.success(`${skill.name} found in cache`);
    }
  }

  // Build the rig.toml entry
  let tomlEntry: string;
  if (ref.skill) {
    // Single skill with colon notation
    tomlEntry = ref.ref !== "main" ? `${ownerRepo}:${ref.skill}@${ref.ref}` : `${ownerRepo}:${ref.skill}`;
  } else {
    // Whole repo
    tomlEntry = ref.ref !== "main" ? `${ownerRepo}@${ref.ref}` : ownerRepo;
  }

  config.skills.requires.push(tomlEntry);
  writeRigToml(cwd, config);

  log.success(`Added ${chalk.cyan(tomlEntry)} to rig.toml`);

  // Offer to auto-sync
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
