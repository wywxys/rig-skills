export interface LockEntry {
  /** Skill name from SKILL.md frontmatter, e.g. "vercel-react-best-practices" */
  name: string;
  /** GitHub repo identifier, e.g. "vercel-labs/agent-skills" */
  repo: string;
  /** Skill subfolder name in the GitHub repo, e.g. "react-best-practices" */
  skill_folder: string;
  /** Git ref used (branch, tag, or commit), e.g. "main" or "v1.0.0" */
  version: string;
  hash: string;
  source: string;
  activated_by: string;
}

export interface RigLock {
  skills: LockEntry[];
}
