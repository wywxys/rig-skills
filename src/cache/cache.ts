import {
    cpSync,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    rmSync,
    statSync,
    writeFileSync,
} from "fs";
import { join } from "path";
import { CACHE_DIR } from "../config/index.ts";
import { sha256Buffer } from "../util/hash.ts";

export interface CacheEntry {
  repo: string;        // e.g. "vercel-labs/agent-skills"
  skillFolder: string; // e.g. "react-best-practices"
  hash: string;
  path: string;
  size: number;
}

export interface SkillMetadata {
  repo: string;
  skillFolder: string;
  description?: string;
  source: string;
  hash: string;
  files: string[];
}

function ensureCacheDir(): void {
  if (!existsSync(CACHE_DIR)) {
    mkdirSync(CACHE_DIR, { recursive: true });
  }
}

/** Convert "owner/repo" → "owner__repo" for filesystem-safe directory name */
function repoKey(repo: string): string {
  return repo.replaceAll("/", "__");
}

/** Full path: ~/.rig/cache/<owner__repo>/<skillFolder>/ */
function cacheEntryPath(repo: string, skillFolder: string): string {
  return join(CACHE_DIR, repoKey(repo), skillFolder);
}

export function isCached(repo: string, skillFolder: string): boolean {
  const p = cacheEntryPath(repo, skillFolder);
  return existsSync(p) && existsSync(join(p, "SKILL.md"));
}

export function getCachedPath(repo: string, skillFolder: string): string | null {
  const p = cacheEntryPath(repo, skillFolder);
  return existsSync(p) ? p : null;
}

/**
 * Download a single SKILL.md from a raw GitHub URL and cache it.
 * Returns the cache directory path for the skill.
 */
export async function downloadAndCache(
  repo: string,
  skillFolder: string,
  sourceUrl: string
): Promise<string> {
  ensureCacheDir();
  const entryPath = cacheEntryPath(repo, skillFolder);

  // Check existing valid cache
  if (existsSync(entryPath)) {
    const metaPath = join(entryPath, "metadata.json");
    if (existsSync(metaPath) && existsSync(join(entryPath, "SKILL.md"))) {
      return entryPath;
    }
  }

  mkdirSync(entryPath, { recursive: true });

  try {
    const headers: Record<string, string> = {
      "User-Agent": "rig-skills/0.1.0",
    };
    const token = process.env["GITHUB_TOKEN"];
    if (token) headers["Authorization"] = `token ${token}`;

    const response = await fetch(sourceUrl, { headers });
    if (!response.ok) {
      throw new Error(`Failed to download ${repo}/${skillFolder}: HTTP ${response.status}`);
    }

    const body = await response.arrayBuffer();
    const buf = Buffer.from(body);
    const hash = sha256Buffer(buf);
    const text = new TextDecoder().decode(buf);

    writeFileSync(join(entryPath, "SKILL.md"), text, "utf-8");

    const metadata: SkillMetadata = {
      repo,
      skillFolder,
      source: sourceUrl,
      hash,
      files: ["SKILL.md"],
    };
    writeFileSync(
      join(entryPath, "metadata.json"),
      JSON.stringify(metadata, null, 2),
      "utf-8"
    );

    return entryPath;
  } catch (err) {
    rmSync(entryPath, { recursive: true, force: true });
    throw err;
  }
}

/**
 * Create a local cache entry without downloading.
 * Used for the built-in rig skill or offline fallback.
 */
export function createLocalCacheEntry(
  repo: string,
  skillFolder: string,
  content: string,
  source: string
): string {
  ensureCacheDir();
  const entryPath = cacheEntryPath(repo, skillFolder);
  mkdirSync(entryPath, { recursive: true });

  writeFileSync(join(entryPath, "SKILL.md"), content, "utf-8");

  const hash = sha256Buffer(Buffer.from(content, "utf-8"));
  const metadata: SkillMetadata = {
    repo,
    skillFolder,
    source,
    hash,
    files: ["SKILL.md"],
  };
  writeFileSync(
    join(entryPath, "metadata.json"),
    JSON.stringify(metadata, null, 2),
    "utf-8"
  );

  return entryPath;
}

export function getCacheMetadata(repo: string, skillFolder: string): SkillMetadata | null {
  const entryPath = cacheEntryPath(repo, skillFolder);
  const metaPath = join(entryPath, "metadata.json");
  if (!existsSync(metaPath)) return null;
  try {
    return JSON.parse(readFileSync(metaPath, "utf-8"));
  } catch {
    return null;
  }
}

/**
 * List all cached skills across all repos.
 * Traverses ~/.rig/cache/<repo_dir>/<skill_dir>/ structure.
 */
export function listCacheEntries(): CacheEntry[] {
  ensureCacheDir();
  const entries: CacheEntry[] = [];

  if (!existsSync(CACHE_DIR)) return entries;

  for (const repoDir of readdirSync(CACHE_DIR)) {
    const repoDirPath = join(CACHE_DIR, repoDir);
    if (!statSync(repoDirPath).isDirectory()) continue;

    for (const skillDir of readdirSync(repoDirPath)) {
      const skillDirPath = join(repoDirPath, skillDir);
      if (!statSync(skillDirPath).isDirectory()) continue;

      const metaPath = join(skillDirPath, "metadata.json");
      if (!existsSync(metaPath)) continue;

      try {
        const meta = JSON.parse(readFileSync(metaPath, "utf-8")) as SkillMetadata;
        let totalSize = 0;
        for (const file of readdirSync(skillDirPath)) {
          totalSize += statSync(join(skillDirPath, file)).size;
        }

        entries.push({
          repo: meta.repo || repoDir.replaceAll("__", "/"),
          skillFolder: meta.skillFolder || skillDir,
          hash: meta.hash,
          path: skillDirPath,
          size: totalSize,
        });
      } catch {
        // skip corrupted entries
      }
    }
  }

  return entries;
}

export function removeCacheEntry(repo: string, skillFolder: string): boolean {
  const entryPath = cacheEntryPath(repo, skillFolder);
  if (!existsSync(entryPath)) return false;
  rmSync(entryPath, { recursive: true, force: true });
  return true;
}

/**
 * Remove cache entries not in the referenced set.
 * referencedKeys: Set of "owner__repo/skillFolder" strings.
 */
export function cleanUnreferencedCache(referencedKeys: Set<string>): number {
  ensureCacheDir();
  let cleaned = 0;

  if (!existsSync(CACHE_DIR)) return 0;

  for (const repoDir of readdirSync(CACHE_DIR)) {
    const repoDirPath = join(CACHE_DIR, repoDir);
    if (!statSync(repoDirPath).isDirectory()) continue;

    for (const skillDir of readdirSync(repoDirPath)) {
      const skillDirPath = join(repoDirPath, skillDir);
      if (!statSync(skillDirPath).isDirectory()) continue;

      const key = `${repoDir}/${skillDir}`;
      if (!referencedKeys.has(key)) {
        rmSync(skillDirPath, { recursive: true, force: true });
        cleaned++;
      }
    }

    // Remove empty repo dirs
    try {
      const remaining = readdirSync(repoDirPath);
      if (remaining.length === 0) {
        rmSync(repoDirPath, { recursive: true, force: true });
      }
    } catch {
      // ignore
    }
  }

  return cleaned;
}

/**
 * Copy cached skill files to a target directory (platform skill dir).
 * Copies recursively for platforms that support directories.
 */
export function copyCacheToTarget(
  repo: string,
  skillFolder: string,
  targetDir: string
): void {
  const entryPath = cacheEntryPath(repo, skillFolder);
  if (!existsSync(entryPath)) {
    throw new Error(`Cache entry not found: ${repo}/${skillFolder}`);
  }

  mkdirSync(targetDir, { recursive: true });
  cpSync(entryPath, targetDir, { recursive: true, force: true });

  // Remove metadata.json from target (not needed in platform dirs)
  const metaTarget = join(targetDir, "metadata.json");
  if (existsSync(metaTarget)) {
    rmSync(metaTarget, { force: true });
  }
}

/**
 * For Cursor flat-file mode: copy SKILL.md as a flat .md file.
 * Cursor expects .cursor/rules/<name>.md (no subdirectories).
 */
export function copyCacheToTargetFlat(
  repo: string,
  skillFolder: string,
  targetDir: string,
  flatFileName: string
): void {
  const entryPath = cacheEntryPath(repo, skillFolder);
  const skillMdPath = join(entryPath, "SKILL.md");
  if (!existsSync(skillMdPath)) {
    throw new Error(`Cache entry SKILL.md not found: ${repo}/${skillFolder}`);
  }

  mkdirSync(targetDir, { recursive: true });
  cpSync(skillMdPath, join(targetDir, flatFileName), { force: true });
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
