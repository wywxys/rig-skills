import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { listRemoteSkills } from "../bridge/index.ts";
import { REGISTRY_INDEX_PATH, RIG_DIR } from "../config/index.ts";

// Known GitHub repos on skills.sh (top entries from leaderboard + curated list)
export interface RepoEntry {
  repo: string;
  description: string;
  tags: string[];
  skillsPath?: string; // path to skills dir inside repo, defaults to "skills"
  installCount?: number;
}

export interface SkillInfo {
  name: string;       // folder name in repo (e.g., "react-best-practices")
  frontmatterName?: string; // name: field from SKILL.md frontmatter
  description?: string;
  repo: string;       // "owner/repo"
  downloadUrl: string; // raw.githubusercontent.com URL for SKILL.md
}

export interface RepoIndex {
  updated_at: string;
  repos: RepoEntry[];
  skillsByRepo: Record<string, SkillInfo[]>; // keyed by repo identifier
}

const GITHUB_API = "https://api.github.com";
const GITHUB_RAW = "https://raw.githubusercontent.com";
const REGISTRY_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export const KNOWN_REPOS: RepoEntry[] = [
  {
    repo: "vercel-labs/agent-skills",
    description: "Vercel official React, Next.js, web design, and deployment skills",
    tags: ["react", "nextjs", "vercel", "deploy", "frontend", "web-design"],
    installCount: 196_500,
  },
  {
    repo: "anthropics/skills",
    description: "Anthropic official skills: PDF, Office docs, design, Claude API, MCP, webapp testing",
    tags: ["pdf", "design", "claude", "mcp", "testing", "docx", "xlsx", "pptx"],
    installCount: 145_000,
  },
  {
    repo: "remotion-dev/skills",
    description: "Remotion video rendering skills for AI agents",
    tags: ["video", "remotion", "rendering", "animation"],
    installCount: 137_200,
  },
  {
    repo: "microsoft/github-copilot-for-azure",
    description: "Azure cloud development skills (AI, compute, storage, networking)",
    tags: ["azure", "cloud", "microsoft", "devops"],
    installCount: 129_800,
  },
  {
    repo: "browser-use/browser-use",
    description: "Browser automation and web scraping skills",
    tags: ["browser", "automation", "scraping", "web"],
    skillsPath: "skills",
    installCount: 47_800,
  },
  {
    repo: "obra/superpowers",
    description: "AI brainstorming, creativity, and ideation skills",
    tags: ["brainstorming", "creativity", "ideation", "productivity"],
    installCount: 49_500,
  },
  {
    repo: "sleekdotdesign/agent-skills",
    description: "Mobile app design skills for AI agents",
    tags: ["design", "mobile", "ui", "ux"],
    installCount: 117_000,
  },
  {
    repo: "vercel-labs/skills",
    description: "find-skills: discover relevant skills for your project",
    tags: ["meta", "discovery", "skills"],
    installCount: 499_300,
  },
  {
    repo: "reactjs/react.dev",
    description: "Official React documentation and expert coding skills",
    tags: ["react", "frontend", "documentation"],
    installCount: 615,
  },
  {
    repo: "react-native-community/skills",
    description: "React Native upgrade and best practices skills",
    tags: ["react-native", "mobile", "expo"],
    installCount: 274,
  },
];

// Simple in-memory cache for fetched skills per repo (session-level)
const sessionCache = new Map<string, SkillInfo[]>();

function ensureRigDir(): void {
  if (!existsSync(RIG_DIR)) {
    mkdirSync(RIG_DIR, { recursive: true });
  }
}

function loadLocalRepoIndex(): RepoIndex | null {
  if (!existsSync(REGISTRY_INDEX_PATH)) return null;
  try {
    const raw = readFileSync(REGISTRY_INDEX_PATH, "utf-8");
    const index = JSON.parse(raw) as RepoIndex;
    // Check TTL
    const age = Date.now() - new Date(index.updated_at).getTime();
    if (age > REGISTRY_CACHE_TTL_MS) return null; // stale
    return index;
  } catch {
    return null;
  }
}

function saveLocalRepoIndex(index: RepoIndex): void {
  ensureRigDir();
  writeFileSync(REGISTRY_INDEX_PATH, JSON.stringify(index, null, 2), "utf-8");
}

/**
 * Fetch the list of skills from a repo.
 *
 * Strategy:
 * 1. Try skills.sh CLI (`skills add <source> --list`) for full discovery
 * 2. Fallback to GitHub API for direct SKILL.md listing
 *
 * The skills CLI handles more discovery paths (root SKILL.md, .curated/,
 * .experimental/, plugin manifests) than our GitHub API approach.
 */
export async function fetchRepoSkills(
  owner: string,
  repo: string,
  ref = "main"
): Promise<SkillInfo[]> {
  const cacheKey = `${owner}/${repo}@${ref}`;
  if (sessionCache.has(cacheKey)) {
    return sessionCache.get(cacheKey)!;
  }

  const ownerRepo = `${owner}/${repo}`;

  // Strategy 1: Use skills.sh CLI for discovery
  try {
    const remoteSkills = await listRemoteSkills(ownerRepo);
    if (remoteSkills.length > 0) {
      const repoEntry = KNOWN_REPOS.find((r) => r.repo === ownerRepo);
      const skillsPath = repoEntry?.skillsPath ?? "skills";

      const skills: SkillInfo[] = remoteSkills.map((s) => ({
        name: s.name,
        description: s.description,
        repo: ownerRepo,
        downloadUrl: `${GITHUB_RAW}/${owner}/${repo}/${ref}/${skillsPath}/${s.name}/SKILL.md`,
      }));
      sessionCache.set(cacheKey, skills);
      return skills;
    }
  } catch {
    // skills CLI not available or failed, fallback to GitHub API
  }

  // Strategy 2: Fallback to GitHub API
  return fetchRepoSkillsViaGitHub(owner, repo, ref);
}

/**
 * Fallback: fetch skills list via GitHub API.
 */
async function fetchRepoSkillsViaGitHub(
  owner: string,
  repo: string,
  ref: string
): Promise<SkillInfo[]> {
  const cacheKey = `${owner}/${repo}@${ref}`;
  const ownerRepo = `${owner}/${repo}`;

  const repoEntry = KNOWN_REPOS.find((r) => r.repo === ownerRepo);
  const skillsPath = repoEntry?.skillsPath ?? "skills";

  const apiUrl = `${GITHUB_API}/repos/${owner}/${repo}/contents/${skillsPath}?ref=${ref}`;

  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "rig-skills/0.1.0",
  };
  const token = process.env["GITHUB_TOKEN"];
  if (token) headers["Authorization"] = `token ${token}`;

  try {
    const response = await fetch(apiUrl, { headers });
    if (!response.ok) {
      if (response.status === 403 || response.status === 429) {
        throw new Error(
          `GitHub API rate limit exceeded. Set GITHUB_TOKEN env var to increase limits.`
        );
      }
      if (response.status === 404) {
        throw new Error(
          `Repository ${owner}/${repo} or its skills/ directory not found.`
        );
      }
      throw new Error(`GitHub API returned HTTP ${response.status}`);
    }

    const items = (await response.json()) as Array<{
      name: string;
      type: string;
      download_url: string | null;
    }>;

    const skills: SkillInfo[] = items
      .filter((item) => item.type === "dir")
      .map((item) => ({
        name: item.name,
        repo: ownerRepo,
        downloadUrl: `${GITHUB_RAW}/${owner}/${repo}/${ref}/${skillsPath}/${item.name}/SKILL.md`,
      }));

    sessionCache.set(cacheKey, skills);
    return skills;
  } catch (err: any) {
    sessionCache.set(cacheKey, []);
    throw err;
  }
}

/**
 * Search across known repos and their known skills.
 * Uses local index if available, otherwise falls back to known repos metadata.
 */
export function searchKnownRepos(query: string): RepoEntry[] {
  const q = query.toLowerCase();
  return KNOWN_REPOS.filter(
    (r) =>
      r.repo.toLowerCase().includes(q) ||
      r.description.toLowerCase().includes(q) ||
      r.tags.some((t) => t.toLowerCase().includes(q))
  );
}

export function findKnownRepo(ownerRepo: string): RepoEntry | undefined {
  return KNOWN_REPOS.find((r) => r.repo === ownerRepo);
}

export interface RegistryEntry {
  name: string;
  repo: string;
  description: string;
  tags: string[];
  version: string;
  installCount?: number;
  skillsUrl: string;
}

export function knownReposToEntries(): RegistryEntry[] {
  return KNOWN_REPOS.map((r) => ({
    name: r.repo,
    repo: r.repo,
    description: r.description,
    tags: r.tags,
    version: "latest",
    installCount: r.installCount,
    skillsUrl: `https://skills.sh/${r.repo}`,
  }));
}

/**
 * Search the registry. Matches against name, description, tags.
 */
export function searchRegistry(query: string): RegistryEntry[] {
  const q = query.toLowerCase();
  return knownReposToEntries().filter(
    (e) =>
      e.name.toLowerCase().includes(q) ||
      e.description.toLowerCase().includes(q) ||
      e.tags.some((t) => t.toLowerCase().includes(q))
  );
}

/**
 * Return the full registry index.
 */
export async function fetchRegistryIndex(): Promise<RegistryEntry[]> {
  const cached = loadLocalRepoIndex();
  if (!cached) {
    const index: RepoIndex = {
      updated_at: new Date().toISOString(),
      repos: KNOWN_REPOS,
      skillsByRepo: {},
    };
    saveLocalRepoIndex(index);
  }
  return knownReposToEntries();
}
