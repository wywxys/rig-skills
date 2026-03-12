/**
 * Bridge layer for invoking Vercel's `skills` CLI programmatically.
 *
 * Rig delegates skill discovery, listing, searching, and downloading
 * to the official `skills` CLI (npm package: "skills") and parses its
 * stdout to extract structured data.
 */

import { existsSync } from "fs";
import { join } from "path";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RemoteSkill {
  name: string;
  description: string;
  repo: string; // "owner/repo"
}

export interface SkillSearchResult {
  repo: string; // "owner/repo"
  skill: string; // skill name
  installs: number;
  url: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolve the path to the `skills` binary installed as a dependency. */
function resolveSkillsBin(): string {
  // Prefer local node_modules/.bin/skills
  const localBin = join(
    import.meta.dir,
    "../../node_modules/.bin/skills"
  );
  if (existsSync(localBin)) return localBin;

  // Fallback: assume `skills` is on PATH (installed globally or via npx)
  return "skills";
}

/**
 * Run a `skills` CLI command and return its raw stdout.
 * Returns null if the command fails.
 */
async function runSkillsCli(
  args: string[],
  timeoutMs = 60_000
): Promise<string | null> {
  const bin = resolveSkillsBin();

  try {
    const proc = Bun.spawn([bin, ...args], {
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1", DISABLE_TELEMETRY: "1" },
    });

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => {
        proc.kill();
        resolve(null);
      }, timeoutMs)
    );

    const outputPromise = new Response(proc.stdout).text();
    const result = await Promise.race([outputPromise, timeoutPromise]);

    await proc.exited;

    return result;
  } catch {
    return null;
  }
}

/** Strip ANSI escape codes from a string. */
function stripAnsi(str: string): string {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1b\[[0-9;]*[a-zA-Z]|\x1b\].*?\x07/g, "").replace(/\[[\?]?[0-9]*[a-zA-Z]/g, "");
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * List available skills in a remote repository using `skills add <source> --list`.
 *
 * Returns an array of RemoteSkill objects parsed from the CLI output.
 */
export async function listRemoteSkills(
  source: string
): Promise<RemoteSkill[]> {
  const raw = await runSkillsCli(["add", source, "--list"]);
  if (!raw) return [];

  const clean = stripAnsi(raw);
  const skills: RemoteSkill[] = [];

  // Parse the output format:
  //   <skill-name>
  //
  //     <description text>
  const lines = clean.split("\n");
  let currentName = "";
  let currentDesc = "";
  let capturing = false;

  for (const line of lines) {
    const trimmed = line.trim();

    // Skip header/chrome lines
    if (
      !trimmed ||
      trimmed.startsWith("███") ||
      trimmed.startsWith("╔") ||
      trimmed.startsWith("╚") ||
      trimmed.startsWith("┌") ||
      trimmed.startsWith("│") ||
      trimmed.startsWith("└") ||
      trimmed.startsWith("◇") ||
      trimmed.startsWith("◒") ||
      trimmed.startsWith("◐") ||
      trimmed.startsWith("◓") ||
      trimmed.startsWith("◑") ||
      trimmed.startsWith("Tip:") ||
      trimmed.startsWith("Source:") ||
      trimmed.startsWith("Use --skill")
    ) {
      // But check if it's an "inner" section that has skill content
      const inner = trimmed.replace(/^[│┌└]\s*/, "").trim();
      if (!inner) continue;

      // Might be a skill name or description inside box chars
      if (
        !inner.startsWith("◇") &&
        !inner.startsWith("Tip") &&
        !inner.startsWith("Source") &&
        !inner.startsWith("Use ") &&
        !inner.startsWith("skills") &&
        !inner.startsWith("Available") &&
        !inner.startsWith("Found") &&
        !inner.startsWith("Repository") &&
        !inner.startsWith("Cloning")
      ) {
        // Could be a skill name (short, no spaces usually) or description
        if (!capturing && inner.match(/^[a-z][a-z0-9-]*$/)) {
          if (currentName && currentDesc) {
            skills.push({
              name: currentName,
              description: currentDesc.trim(),
              repo: source,
            });
          }
          currentName = inner;
          currentDesc = "";
          capturing = true;
        } else if (capturing && inner.length > 0) {
          currentDesc += (currentDesc ? " " : "") + inner;
        }
      }
      continue;
    }

    // Non-box line — might be a skill name or description
    if (trimmed.match(/^[a-z][a-z0-9-]*$/) && trimmed.length < 80) {
      if (currentName && currentDesc) {
        skills.push({
          name: currentName,
          description: currentDesc.trim(),
          repo: source,
        });
      }
      currentName = trimmed;
      currentDesc = "";
      capturing = true;
    } else if (capturing && trimmed.length > 0) {
      currentDesc += (currentDesc ? " " : "") + trimmed;
    }
  }

  // Push last skill
  if (currentName && currentDesc) {
    skills.push({
      name: currentName,
      description: currentDesc.trim(),
      repo: source,
    });
  }

  return skills;
}

/**
 * Search for skills using `skills find <query>`.
 *
 * Returns structured search results parsed from the CLI output.
 */
export async function findSkills(
  query: string
): Promise<SkillSearchResult[]> {
  const raw = await runSkillsCli(["find", query]);
  if (!raw) return [];

  const clean = stripAnsi(raw);
  const results: SkillSearchResult[] = [];

  // Parse output format:
  //   owner/repo@skill-name  NNN installs
  //   └ https://skills.sh/...
  const lines = clean.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]?.trim() ?? "";

    // Match: "owner/repo@skill-name  NNN installs"
    const match = line.match(
      /^([a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+)@([a-zA-Z0-9._-]+)\s+(\d[\d,]*)\s+installs?$/
    );
    if (match) {
      const [, repo = "", skill = "", installStr = "0"] = match;
      const installs = parseInt(installStr.replace(/,/g, ""), 10);

      // Next line might have URL
      const nextLine = lines[i + 1]?.trim() ?? "";
      const urlMatch = nextLine.match(/https?:\/\/\S+/);
      const url = urlMatch ? urlMatch[0] : `https://skills.sh/${repo}/${skill}`;

      results.push({ repo, skill, installs, url });
    }
  }

  return results;
}

/**
 * Install skills from a source using `skills add <source>`.
 *
 * This delegates the actual git clone + file copy to the skills CLI.
 * Rig then picks up the files from the platform directory.
 *
 * @param source - Repo reference (e.g. "vercel-labs/agent-skills")
 * @param agents - Target agent names (e.g. ["claude-code", "cursor"])
 * @param skills - Specific skill names, or ["*"] for all
 * @param cwd - Working directory
 * @param copy - If true, copy files instead of symlinking
 */
export async function installViaSkillsCli(
  source: string,
  agents: string[],
  skills: string[],
  cwd: string,
  copy = true
): Promise<boolean> {
  const args = ["add", source];

  if (agents.length > 0) {
    args.push("--agent", ...agents);
  }

  if (skills.length > 0) {
    args.push("--skill", ...skills);
  }

  if (copy) {
    args.push("--copy");
  }

  args.push("-y"); // skip prompts

  const bin = resolveSkillsBin();

  try {
    const proc = Bun.spawn([bin, ...args], {
      cwd,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1", DISABLE_TELEMETRY: "1" },
    });

    await proc.exited;
    return proc.exitCode === 0;
  } catch {
    return false;
  }
}

/**
 * Check if the `skills` CLI is available.
 */
export async function isSkillsCliAvailable(): Promise<boolean> {
  const raw = await runSkillsCli(["--version"], 10_000);
  return raw !== null && raw.trim().length > 0;
}

/**
 * Get the version of the installed `skills` CLI.
 */
export async function getSkillsCliVersion(): Promise<string | null> {
  const raw = await runSkillsCli(["--version"], 10_000);
  if (!raw) return null;
  const clean = stripAnsi(raw).trim();
  // May print just a version number or "skills vX.Y.Z"
  const match = clean.match(/(\d+\.\d+\.\d+)/);
  return match ? match[1]! : clean;
}
