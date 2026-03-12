# Rig — Agent Skills Package Manager

Rig is a package manager for AI agent skills, much like npm for Node.js or uv for Python — but for SKILL.md instruction files used by AI coding agents.

Declare your skills in `rig.toml`, run `rig sync`, and all target AI platform directories are updated automatically.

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

## Prerequisites

- [Bun](https://bun.sh) runtime (v1.2+)
- Git
- (Optional) `GITHUB_TOKEN` environment variable to avoid GitHub API rate limits

## Installation

```bash
# Clone the repository
git clone <repo-url> && cd rig-skills

# Install dependencies
bun install

# Link the CLI globally (makes the `rig` command available system-wide)
bun link
```

After installation, use the `rig` command directly, or run via `bun run ./bin/rig.ts`.

## Quick Start

### 1. Initialize a project

Run in your project root:

```bash
rig init
```

The interactive wizard will:

1. Scan project files (package.json, Cargo.toml, pyproject.toml, etc.)
2. Detect frameworks (Next.js, Python, Docker, etc.)
3. Recommend appropriate skill packages
4. Ask which AI platforms to target
5. Generate a `rig.toml` configuration file
6. Optionally run `rig sync` immediately

### 2. Sync skills

```bash
rig sync
```

The core command. Reads `rig.toml`, evaluates context rules, downloads skills to the global cache at `~/.rig/cache/`, generates `rig.lock`, and copies skills to each platform's directory.

### 3. Add skills

```bash
# Search for available skills
rig search react
rig suggest              # context-aware recommendations

# Add an entire skill repository
rig add vercel-labs/agent-skills

# Add a specific skill
rig add anthropics/skills:pdf

# Pin to a version
rig add vercel-labs/agent-skills@v1.2.0

# Apply changes
rig sync
```

### 4. Remove skills

```bash
rig remove vercel-labs/agent-skills
rig remove anthropics/skills:pdf
rig sync
```

## Commands

| Command                   | Description                                           |
| ------------------------- | ----------------------------------------------------- |
| `rig init`                | Interactive setup wizard, generates rig.toml          |
| `rig add <owner/repo>`    | Add a skill repository to rig.toml                    |
| `rig remove <owner/repo>` | Remove a skill repository from rig.toml               |
| `rig sync [--force]`      | Sync skills to all target platform directories        |
| `rig status`              | Show current config, detected platform, active skills |
| `rig suggest`             | Context-aware skill recommendations                   |
| `rig search <query>`      | Search the skills.sh registry and known repos         |
| `rig doctor`              | Run a full diagnostic check                           |
| `rig cache list`          | List all cached skills with sizes                     |
| `rig cache clean`         | Remove unreferenced cache entries                     |

## rig.toml Configuration

`rig.toml` is the single source of truth for your project's skills. Commit it to git.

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

### Full Example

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
]
disable = [
  "vercel-react-best-practices:deployment-guide",
]

[platforms]
targets = ["claude-code", "cursor", "opencode"]
```

### Requires Format

| Format                    | Meaning                              |
| ------------------------- | ------------------------------------ |
| `"owner/repo"`            | All skills from the repo (latest)    |
| `"owner/repo:skill"`      | A specific skill only                |
| `"owner/repo@v1.0"`       | Pinned to a git tag                  |
| `"owner/repo:skill@v1.0"` | Specific skill at a specific version |

## Recommended Skills

| Project Type       | Command                                      |
| ------------------ | -------------------------------------------- |
| React / Next.js    | `rig add vercel-labs/agent-skills`           |
| React (core)       | `rig add reactjs/react.dev`                  |
| PDF processing     | `rig add anthropics/skills:pdf`              |
| Word documents     | `rig add anthropics/skills:docx`             |
| Excel spreadsheets | `rig add anthropics/skills:xlsx`             |
| Claude API         | `rig add anthropics/skills:claude-api`       |
| MCP servers        | `rig add anthropics/skills:mcp-builder`      |
| Frontend design    | `rig add anthropics/skills:frontend-design`  |
| Azure cloud        | `rig add microsoft/github-copilot-for-azure` |
| Video rendering    | `rig add remotion-dev/skills`                |

## Architecture

```
bin/rig.ts          CLI entry point
src/
├── cli/            Command router (yargs) + subcommand handlers
├── config/         Global config (~/.rig/config.toml) + path constants
├── toml/           rig.toml parser/serializer + SKILL.md frontmatter parser
├── lock/           rig.lock parser/serializer
├── cache/          Global cache management (~/.rig/cache/)
├── context/        Project scanning + context rule evaluation + skill suggestions
├── platform/       Platform adapters (directory sync for 12 platforms)
├── bridge/         Bridge to Vercel's skills.sh CLI
├── registry/       Known repos + GitHub API fallback + search
└── util/           SHA-256 hashing + logging utilities
assets/
└── SKILL.md        Built-in rig skill (injected into all platforms during sync)
```

## Development

```bash
bun install          # Install dependencies
bun run dev          # Run in development mode
bun run build        # Build to dist/
bun run typecheck    # TypeScript type checking
bun test             # Run tests
```

## Troubleshooting

```bash
# Platform directories are empty or stale
rig doctor && rig sync

# Skill download fails — set GITHUB_TOKEN or force retry
export GITHUB_TOKEN=ghp_xxx
rig sync --force

# rig.lock is out of sync
rig sync

# Reset everything
rig cache clean && rig sync

# Agent can't see skills
rig status    # Verify correct platform detection
rig doctor    # Full diagnostic
```

## Supported Platforms

Claude Code, Cursor, OpenCode, Codex CLI, Windsurf, Gemini CLI, Goose, Roo Code, GitHub Copilot, Cline, Kiro, Amp

## License

MIT
