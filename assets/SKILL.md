---
name: rig
description:
  Rig is the agent skills package manager. Use this skill to configure Rig
  for the current project, install and sync AI agent skills, diagnose issues, and get
  recommendations. Follow the step-by-step workflow below to set up skills end-to-end.
  This skill is essential when the user mentions skills, SKILL.md, rig, or agent configuration.
license: MIT
compatibility: Claude Code, Cursor, OpenCode, Codex CLI, Windsurf, Gemini CLI, Goose, Roo Code, GitHub Copilot, Cline, Kiro, Amp
metadata:
  author: rig-skills
  version: "0.1.0"
  homepage: https://github.com/rig-skills/rig
---

# Rig — Agent Skills Package Manager

Rig manages SKILL.md files across 12+ AI coding platforms. Declare skills in `rig.toml`, run `rig sync`, and every configured platform directory is updated. One file, one command, all platforms.

Rig uses Vercel's `skills` CLI (skills.sh) under the hood for skill discovery and fetching from the open agent skills ecosystem.

```
rig.toml → rig sync → .claude/skills/
                     → .cursor/rules/
                     → .opencode/skills/
                     → .codex/instructions/
                     → .windsurf/rules/
                     → .gemini/skills/
                     → .goose/skills/
                     → .roo/skills/
                     → .agents/skills/   (GitHub Copilot)
                     → .cline/skills/
                     → .kiro/skills/
                     → .amp/skills/
```

---

## Step 1: Identify the Current Agent Platform

Before doing anything, determine which agent platform is running so you provide correct paths and behavior. Use these detection methods in order:

### Environment Variable Detection

| Variable                                                 | Platform           |
| -------------------------------------------------------- | ------------------ |
| `CLAUDE_CODE_ENTRYPOINT` or `CLAUDE_CODE`                | **Claude Code**    |
| `CURSOR_SESSION` or `CURSOR_TRACE_ID` or `CURSOR_EDITOR` | **Cursor**         |
| `OPENCODE_SESSION` or `OPENCODE`                         | **OpenCode**       |
| `OPENAI_CODEX` or `CODEX_CLI`                            | **Codex CLI**      |
| `WINDSURF_SESSION` or `CODEIUM_API_KEY`                  | **Windsurf**       |
| `GEMINI_CLI` or `GOOGLE_GENAI_API_KEY`                   | **Gemini CLI**     |
| `GOOSE_SESSION` or `GOOSE`                               | **Goose**          |
| `ROO_SESSION` or `ROO_CODE`                              | **Roo Code**       |
| `GITHUB_COPILOT` or `COPILOT_AGENT`                      | **GitHub Copilot** |
| `CLINE_SESSION` or `CLINE`                               | **Cline**          |
| `KIRO_SESSION` or `KIRO_CLI`                             | **Kiro**           |
| `AMP_SESSION` or `AMP`                                   | **Amp**            |

### Directory Detection (fallback)

Check if these directories exist in the project root:

| Directory    | Platform       |
| ------------ | -------------- |
| `.claude/`   | Claude Code    |
| `.cursor/`   | Cursor         |
| `.opencode/` | OpenCode       |
| `.codex/`    | Codex CLI      |
| `.windsurf/` | Windsurf       |
| `.gemini/`   | Gemini CLI     |
| `.goose/`    | Goose          |
| `.roo/`      | Roo Code       |
| `.agents/`   | GitHub Copilot |
| `.cline/`    | Cline          |
| `.kiro/`     | Kiro           |
| `.amp/`      | Amp            |

### Quick command

```bash
rig status    # shows detected platform at the top
```

**If no platform is detected**, ask the user which platform(s) they use.

### Platform Skills Directories

| Platform       | Skills Write Path                     | File Format             |
| -------------- | ------------------------------------- | ----------------------- |
| Claude Code    | `.claude/skills/<name>/SKILL.md`      | Directory with SKILL.md |
| Cursor         | `.cursor/rules/<name>.md`             | Flat .md files          |
| OpenCode       | `.opencode/skills/<name>/SKILL.md`    | Directory with SKILL.md |
| Codex CLI      | `.codex/instructions/<name>/SKILL.md` | Directory with SKILL.md |
| Windsurf       | `.windsurf/rules/<name>/SKILL.md`     | Directory with SKILL.md |
| Gemini CLI     | `.gemini/skills/<name>/SKILL.md`      | Directory with SKILL.md |
| Goose          | `.goose/skills/<name>/SKILL.md`       | Directory with SKILL.md |
| Roo Code       | `.roo/skills/<name>/SKILL.md`         | Directory with SKILL.md |
| GitHub Copilot | `.agents/skills/<name>/SKILL.md`      | Directory with SKILL.md |
| Cline          | `.cline/skills/<name>/SKILL.md`       | Directory with SKILL.md |
| Kiro           | `.kiro/skills/<name>/SKILL.md`        | Directory with SKILL.md |
| Amp            | `.amp/skills/<name>/SKILL.md`         | Directory with SKILL.md |

**Note**: Cursor uses flat `.md` files (no subdirectories). All other platforms use the standard `<name>/SKILL.md` directory structure.

---

## Step 2: Choose the Correct Workflow

### A. New project — no rig.toml exists

Run the interactive setup wizard:

```bash
rig init
```

This will:

1. Scan project files (package.json, Cargo.toml, pyproject.toml, etc.)
2. Detect frameworks (Next.js, Python, Docker, etc.)
3. Recommend appropriate skill packages
4. Ask which agent platforms to target
5. Write `rig.toml` with smart defaults and conditional rules
6. Offer to run `rig sync` immediately

After init completes, verify:

```bash
rig status
rig doctor
```

### B. Existing project — rig.toml already in git

Just sync:

```bash
rig sync
```

This reads `rig.toml` + `rig.lock`, downloads any missing skills, and rebuilds all platform directories.

### C. Add more skills to an existing project

```bash
# Browse what's available
rig suggest              # context-aware recommendations
rig search react         # search skills.sh registry

# Add a skill repo
rig add vercel-labs/agent-skills

# Add a specific skill from a repo
rig add anthropics/skills:pdf

# Apply changes
rig sync
```

### D. Diagnose or fix issues

```bash
rig doctor               # full diagnostic
rig sync --force         # force re-download everything
rig cache clean          # remove stale cache
```

---

## Step 3: Recommend Skills Based on Project Type

Analyze the project and recommend the appropriate skills. Use `rig suggest` for automated recommendations, or follow this decision tree:

### Web Frontend

| Project Type         | Recommended Command                     | Skills Provided                                                                                          |
| -------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| React / Next.js      | `rig add vercel-labs/agent-skills`      | react-best-practices, composition-patterns, web-design-guidelines, deploy-to-vercel, react-native-skills |
| React (core)         | `rig add reactjs/react.dev`             | react-expert                                                                                             |
| React Native / Expo  | `rig add vercel-labs/agent-skills`      | react-native-skills                                                                                      |
| React Native upgrade | `rig add react-native-community/skills` | upgrade-react-native                                                                                     |

### Backend / General

| Project Type              | Recommended Command         | Skills Provided                                  |
| ------------------------- | --------------------------- | ------------------------------------------------ |
| Python / FastAPI / Django | `rig add anthropics/skills` | webapp-testing, frontend-design, doc-coauthoring |
| Go                        | (community skills evolving) |                                                  |
| Rust                      | (community skills evolving) |                                                  |

### Document Processing

| Need                       | Command                          |
| -------------------------- | -------------------------------- |
| PDF generation/editing     | `rig add anthropics/skills:pdf`  |
| Word documents (.docx)     | `rig add anthropics/skills:docx` |
| Excel spreadsheets (.xlsx) | `rig add anthropics/skills:xlsx` |
| PowerPoint (.pptx)         | `rig add anthropics/skills:pptx` |

### AI / MCP Development

| Need                   | Command                                 |
| ---------------------- | --------------------------------------- |
| Claude API integration | `rig add anthropics/skills:claude-api`  |
| MCP server building    | `rig add anthropics/skills:mcp-builder` |
| AI brainstorming       | `rig add obra/superpowers`              |

### UI / Design

| Need                   | Command                                      |
| ---------------------- | -------------------------------------------- |
| Frontend design system | `rig add anthropics/skills:frontend-design`  |
| Canvas/drawing         | `rig add anthropics/skills:canvas-design`    |
| Theme/branding         | `rig add anthropics/skills:theme-factory`    |
| Brand guidelines       | `rig add anthropics/skills:brand-guidelines` |
| Mobile design          | `rig add sleekdotdesign/agent-skills`        |
| Skill creation         | `rig add anthropics/skills:skill-creator`    |

### DevOps / Cloud

| Need                       | Command                                                        |
| -------------------------- | -------------------------------------------------------------- |
| Video rendering (Remotion) | `rig add remotion-dev/skills`                                  |
| Browser automation         | `rig add browser-use/browser-use`                              |
| Azure cloud                | `rig add microsoft/github-copilot-for-azure`                   |
| Vercel deployment          | `rig add vercel-labs/agent-skills` (includes deploy-to-vercel) |

### Universal Recommendations

These are useful for almost any project:

- `vercel-labs/agent-skills` — web development best practices
- `anthropics/skills` — document processing + testing + design
- `anthropics/skills:webapp-testing` — test coverage for any web project

---

## All Commands Reference

### `rig init`

Interactive wizard. Scans project, recommends skills, writes `rig.toml`, optionally runs `rig sync`.

```bash
rig init
```

### `rig add <owner/repo>`

Add a skill repository to `rig.toml`. Fetches skill list via skills.sh, prompts selection if multiple skills exist.

```bash
rig add vercel-labs/agent-skills           # all skills from repo
rig add anthropics/skills:pdf              # specific skill (colon notation)
rig add vercel-labs/agent-skills@v1.2.0    # pinned to git tag
rig add vercel-labs/agent-skills --all     # skip multiselect prompt
```

### `rig remove <owner/repo>`

Remove a skill repo from `rig.toml`:

```bash
rig remove vercel-labs/agent-skills
rig remove anthropics/skills:pdf
```

### `rig sync [--force]`

**Core command.** Reads `rig.toml`, evaluates context rules, downloads skills, writes `rig.lock`, rebuilds platform directories.

```bash
rig sync           # normal sync (uses cache)
rig sync --force   # re-download all skills
```

Pipeline:

1. Load `rig.toml` → evaluate `requires` + `enable_if_exists` − `disable`
2. Discovery via skills.sh CLI (fallback: GitHub API)
3. Download missing skills to `~/.rig/cache/`
4. Write `rig.lock` with sha256 hashes
5. Rebuild all platform directories (idempotent: clean then copy)
6. Inject built-in `rig` skill to all platforms

### `rig status`

Display current configuration: detected platform, target platforms, active skills, disabled skills, conditional rules.

```bash
rig status
```

### `rig suggest`

Context-aware skill recommendations. Scans for: Next.js, React, Nuxt, Svelte, Angular, Vue, Vite, Astro, Remix, Prisma, Drizzle, Docker, Python, Go, Rust, Tailwind CSS, GitHub Actions, Supabase, Firebase, TypeScript, Node.js.

```bash
rig suggest
```

### `rig search <query>`

Search skills.sh registry and known repos:

```bash
rig search react
rig search "video rendering"
rig search azure
```

Shows: repo name, description, install count, `rig add` command.

### `rig doctor`

Full diagnostic:

```bash
rig doctor
```

Checks: rig.toml validity, rig.lock sync state, platform directories, built-in skill presence, cache integrity, platform detection, GITHUB_TOKEN, skills CLI availability.

### `rig cache list` / `rig cache clean`

```bash
rig cache list     # show all cached skills with sizes
rig cache clean    # remove unreferenced entries
```

---

## rig.toml Configuration Guide

`rig.toml` is the **single source of truth**. Commit it to git.

### Minimal

```toml
[project]
name = "my-app"

[skills]
requires = [
  "vercel-labs/agent-skills",
]

[platforms]
targets = ["claude-code"]
```

### Full example

```toml
[project]
name        = "my-saas-app"
description = "Next.js + Supabase SaaS"

[skills]
requires = [
  "vercel-labs/agent-skills",
  "anthropics/skills",
  "anthropics/skills:pdf",
]

[skills.rules]
enable_if_exists = [
  { file = "prisma/schema.prisma", skill = "community/prisma-skills" },
  { file = "Dockerfile",           skill = "community/docker-skills"  },
  { file = "docker-compose.yml",   skill = "community/docker-skills"  },
]
disable = [
  "vercel-react-best-practices:deployment-guide",
]

[platforms]
targets = ["claude-code", "cursor", "opencode"]
```

### `requires` format

| Format                    | Meaning                       |
| ------------------------- | ----------------------------- |
| `"owner/repo"`            | All skills from repo (latest) |
| `"owner/repo:skill"`      | Specific skill only           |
| `"owner/repo@v1.0"`       | Pinned to git tag             |
| `"owner/repo:skill@v1.0"` | Specific skill at tag         |

---

## skills.sh Integration

Rig uses Vercel's open `skills` CLI under the hood. The skills ecosystem at [skills.sh](https://skills.sh) hosts hundreds of community skills.

- Skill discovery uses `skills add <source> --list`
- Search uses `skills find <query>`
- Rig manages the lifecycle: `rig.toml` → cache → platform sync

You can also use the skills CLI directly:

```bash
npx skills find                   # interactive search
npx skills add owner/repo --list  # list skills in a repo
```

---

## Troubleshooting

### Platform directories empty or stale

```bash
rig doctor    # identify the issue
rig sync      # rebuild
```

### Skill download fails

- Set `GITHUB_TOKEN` env var (GitHub rate limits unauthenticated requests)
- Force re-download: `rig sync --force`
- Check cache: `rig cache list`

### rig.lock out of sync

```bash
rig sync      # regenerates from rig.toml
```

### Reset everything

```bash
rig cache clean && rig sync
```

### Agent can't see skills

1. `rig status` — confirm correct platform detected
2. Check skills directory exists for your platform
3. `rig doctor` — full check
4. Ensure rig.toml `[platforms].targets` includes your platform

---

## rig.lock — Do Not Edit

Auto-generated by `rig sync`. Records exact versions and sha256 hashes. Commit to git for reproducible team environments.

```toml
[[skill]]
name         = "vercel-react-best-practices"
repo         = "vercel-labs/agent-skills"
skill_folder = "react-best-practices"
version      = "main"
hash         = "sha256:abc123..."
source       = "https://raw.githubusercontent.com/..."
activated_by = "explicit"
```

---

## Global Cache

All skills at `~/.rig/cache/`. Shared across projects (no duplicates).

```
~/.rig/
├── cache/
│   └── vercel-labs__agent-skills/
│       └── react-best-practices/
│           ├── SKILL.md
│           └── metadata.json
├── registry.json     # 24h TTL
└── config.toml       # registry URL, proxy
```
