import { existsSync } from "fs";
import { resolve } from "path";
import type { RigToml } from "../toml/index.ts";

export interface ContextDecision {
  skill: string;
  activated_by: string;
}

export interface ContextResult {
  activated: ContextDecision[];
  disabled: string[];
}

/** Parsed reference from rig.toml requires list */
export interface RepoRef {
  owner: string;
  repo: string;
  skill?: string;  // specific skill name (colon notation)
  ref: string;     // git ref (tag/branch), defaults to "main"
}

export interface SkillRef {
  name: string;
  version: string;
}

// Static scanner: detect marker files in the project
const FRAMEWORK_MARKERS: Record<string, string[]> = {
  "next.config.js": ["nextjs"],
  "next.config.ts": ["nextjs"],
  "next.config.mjs": ["nextjs"],
  "nuxt.config.ts": ["nuxt"],
  "svelte.config.js": ["svelte"],
  "angular.json": ["angular"],
  "vue.config.js": ["vue"],
  "vite.config.ts": ["vite"],
  "vite.config.js": ["vite"],
  "astro.config.mjs": ["astro"],
  "remix.config.js": ["remix"],

  "prisma/schema.prisma": ["prisma"],
  "drizzle.config.ts": ["drizzle"],

  Dockerfile: ["docker"],
  "docker-compose.yml": ["docker"],
  "docker-compose.yaml": ["docker"],

  "pyproject.toml": ["python"],
  "requirements.txt": ["python"],
  "setup.py": ["python"],

  "go.mod": ["go"],
  "Cargo.toml": ["rust"],

  "tailwind.config.js": ["tailwindcss"],
  "tailwind.config.ts": ["tailwindcss"],

  ".github/workflows": ["github-actions"],
  "supabase/config.toml": ["supabase"],
  "firebase.json": ["firebase"],

  "package.json": ["nodejs"],
  "tsconfig.json": ["typescript"],
};

export function scanProjectContext(cwd: string): string[] {
  const detected: Set<string> = new Set();

  for (const [marker, frameworks] of Object.entries(FRAMEWORK_MARKERS)) {
    if (existsSync(resolve(cwd, marker))) {
      for (const fw of frameworks) {
        detected.add(fw);
      }
    }
  }

  return Array.from(detected);
}

export function evaluateContextRules(
  cwd: string,
  config: RigToml
): ContextResult {
  const activated: ContextDecision[] = [];
  const disabled: string[] = [];

  // 1. Explicit requires — now in "owner/repo" format
  for (const req of config.skills.requires) {
    activated.push({
      skill: req,
      activated_by: "explicit",
    });
  }

  // 2. Conditional enable_if_exists
  if (config.skills.rules?.enable_if_exists) {
    for (const rule of config.skills.rules.enable_if_exists) {
      if (existsSync(resolve(cwd, rule.file))) {
        const alreadyActivated = activated.some((a) => a.skill === rule.skill);
        if (!alreadyActivated) {
          activated.push({
            skill: rule.skill,
            activated_by: `rule:file=${rule.file}`,
          });
        }
      }
    }
  }

  // 3. Disable rules
  if (config.skills.rules?.disable) {
    for (const d of config.skills.rules.disable) {
      disabled.push(d);
    }
  }

  // Filter out disabled skills
  const finalActivated = activated.filter((a) => {
    return !disabled.some((d) => d === a.skill || a.skill.startsWith(d));
  });

  return {
    activated: finalActivated,
    disabled,
  };
}

/**
 * Parse a repo reference string from rig.toml requires list.
 * Formats:
 *   "owner/repo"             → all skills from repo at main
 *   "owner/repo:skill"       → specific skill from repo at main
 *   "owner/repo@v1.0"        → all skills from repo at tag v1.0
 *   "owner/repo:skill@v1.0"  → specific skill from repo at tag v1.0
 */
export function parseRepoRef(ref: string): RepoRef {
  let remaining = ref;
  let gitRef = "main";

  // Extract @ref suffix
  const atIndex = remaining.lastIndexOf("@");
  if (atIndex > 0) {
    gitRef = remaining.substring(atIndex + 1);
    remaining = remaining.substring(0, atIndex);
  }

  // Extract :skill suffix
  let skill: string | undefined;
  const colonIndex = remaining.indexOf(":");
  if (colonIndex > 0) {
    skill = remaining.substring(colonIndex + 1);
    remaining = remaining.substring(0, colonIndex);
  }

  // Split owner/repo
  const slashIndex = remaining.indexOf("/");
  if (slashIndex <= 0) {
    throw new Error(
      `Invalid skill reference "${ref}". Expected format: owner/repo (e.g., "anthropics/skills")`
    );
  }

  return {
    owner: remaining.substring(0, slashIndex),
    repo: remaining.substring(slashIndex + 1),
    ref: gitRef,
    skill,
  };
}

/** Legacy parseSkillRef for backward compat (still used by remove command) */
export function parseSkillRef(ref: string): SkillRef {
  const atIndex = ref.lastIndexOf("@");
  if (atIndex > 0) {
    return {
      name: ref.substring(0, atIndex),
      version: ref.substring(atIndex + 1),
    };
  }
  return { name: ref, version: "latest" };
}

// Map detected contexts to real GitHub skill repos
const CONTEXT_SKILL_MAP: Record<string, string[]> = {
  nextjs: ["vercel-labs/agent-skills"],
  react: ["vercel-labs/agent-skills", "reactjs/react.dev"],
  nuxt: ["vercel-labs/agent-skills"],
  svelte: ["vercel-labs/agent-skills"],
  angular: ["vercel-labs/agent-skills"],
  vue: ["vercel-labs/agent-skills"],
  vite: ["vercel-labs/agent-skills"],
  astro: ["vercel-labs/agent-skills"],
  remix: ["vercel-labs/agent-skills"],
  prisma: ["anthropics/skills"],
  drizzle: ["anthropics/skills"],
  docker: ["anthropics/skills"],
  python: ["anthropics/skills"],
  go: ["anthropics/skills"],
  rust: ["anthropics/skills"],
  tailwindcss: ["vercel-labs/agent-skills"],
  "github-actions": ["anthropics/skills"],
  supabase: ["anthropics/skills"],
  firebase: ["anthropics/skills"],
  typescript: ["vercel-labs/agent-skills"],
  nodejs: ["vercel-labs/agent-skills"],
};

export function suggestSkills(
  cwd: string,
  installedSkills: string[]
): { skill: string; reason: string }[] {
  const detected = scanProjectContext(cwd);
  const suggestions: { skill: string; reason: string }[] = [];
  const seen = new Set<string>();

  for (const context of detected) {
    const candidates = CONTEXT_SKILL_MAP[context] ?? [];
    for (const candidate of candidates) {
      if (!installedSkills.includes(candidate) && !seen.has(candidate)) {
        seen.add(candidate);
        suggestions.push({
          skill: candidate,
          reason: `Detected ${context} in your project`,
        });
      }
    }
  }

  // Always suggest vercel-labs/agent-skills for web projects
  if (
    (detected.includes("nodejs") || detected.includes("typescript")) &&
    !installedSkills.includes("vercel-labs/agent-skills") &&
    !seen.has("vercel-labs/agent-skills")
  ) {
    suggestions.push({
      skill: "vercel-labs/agent-skills",
      reason: "General web development skills",
    });
  }

  // Always suggest anthropics/skills for any project
  if (
    !installedSkills.includes("anthropics/skills") &&
    !seen.has("anthropics/skills")
  ) {
    suggestions.push({
      skill: "anthropics/skills",
      reason: "Official Anthropic skills (PDF, design, testing)",
    });
  }

  return suggestions;
}
