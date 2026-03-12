# Rig — Agent Skills Package Manager

Rig 是一个 AI Agent Skills 包管理器，类似于 npm 之于 Node.js、uv 之于 Python，但管理的是 AI 编码代理的 SKILL.md 技能文件。

在 `rig.toml` 中声明技能，运行 `rig sync`，即可将技能同步到 12+ 个 AI 编码平台的对应目录中。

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

## 环境要求

- [Bun](https://bun.sh) 运行时 (v1.2+)
- Git
- (可选) `GITHUB_TOKEN` 环境变量，用于避免 GitHub API 速率限制

## 安装

```bash
# 克隆项目
git clone <repo-url> && cd rig-skills

# 安装依赖
bun install

# 全局链接 CLI（使 rig 命令全局可用）
bun link
```

安装完成后，可直接使用 `rig` 命令，或用 `bun run ./bin/rig.ts` 运行。

## 快速开始

### 1. 初始化项目

在你的项目根目录下运行：

```bash
rig init
```

交互式向导会：

1. 扫描项目文件（package.json、Cargo.toml、pyproject.toml 等）
2. 检测框架（Next.js、Python、Docker 等）
3. 推荐合适的技能包
4. 询问目标 AI 平台
5. 生成 `rig.toml` 配置文件
6. 可选立即执行 `rig sync`

### 2. 同步技能

```bash
rig sync
```

核心命令。读取 `rig.toml`，评估上下文规则，下载技能到全局缓存 `~/.rig/cache/`，生成 `rig.lock`，然后将技能复制到各平台目录。

### 3. 添加技能

```bash
# 搜索可用技能
rig search react
rig suggest              # 基于项目上下文推荐

# 添加整个技能仓库
rig add vercel-labs/agent-skills

# 添加特定技能
rig add anthropics/skills:pdf

# 固定版本
rig add vercel-labs/agent-skills@v1.2.0

# 同步生效
rig sync
```

### 4. 移除技能

```bash
rig remove vercel-labs/agent-skills
rig remove anthropics/skills:pdf
rig sync
```

## 所有命令

| 命令                      | 说明                             |
| ------------------------- | -------------------------------- |
| `rig init`                | 交互式初始化，生成 rig.toml      |
| `rig add <owner/repo>`    | 添加技能仓库到 rig.toml          |
| `rig remove <owner/repo>` | 从 rig.toml 移除技能仓库         |
| `rig sync [--force]`      | 同步技能到所有目标平台目录       |
| `rig status`              | 显示当前配置、平台检测、活跃技能 |
| `rig suggest`             | 基于项目上下文推荐技能           |
| `rig search <query>`      | 搜索 skills.sh 注册表和已知仓库  |
| `rig doctor`              | 完整诊断检查                     |
| `rig cache list`          | 列出所有缓存的技能及大小         |
| `rig cache clean`         | 清理未引用的缓存条目             |

## rig.toml 配置

`rig.toml` 是项目的唯一配置源，应提交到 git。

### 最小配置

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

### 完整示例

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

### requires 格式

| 格式                      | 含义                     |
| ------------------------- | ------------------------ |
| `"owner/repo"`            | 仓库中所有技能（最新版） |
| `"owner/repo:skill"`      | 仅特定技能               |
| `"owner/repo@v1.0"`       | 固定到 git tag           |
| `"owner/repo:skill@v1.0"` | 特定技能的特定版本       |

## 推荐技能速查

| 项目类型        | 推荐命令                                     |
| --------------- | -------------------------------------------- |
| React / Next.js | `rig add vercel-labs/agent-skills`           |
| React 核心      | `rig add reactjs/react.dev`                  |
| PDF 处理        | `rig add anthropics/skills:pdf`              |
| Word 文档       | `rig add anthropics/skills:docx`             |
| Excel 表格      | `rig add anthropics/skills:xlsx`             |
| Claude API      | `rig add anthropics/skills:claude-api`       |
| MCP 服务器      | `rig add anthropics/skills:mcp-builder`      |
| 前端设计        | `rig add anthropics/skills:frontend-design`  |
| Azure 云        | `rig add microsoft/github-copilot-for-azure` |
| 视频渲染        | `rig add remotion-dev/skills`                |

## 架构概览

```
bin/rig.ts          CLI 入口
src/
├── cli/            命令路由 (yargs) + 各子命令实现
├── config/         全局配置 (~/.rig/config.toml) + 路径常量
├── toml/           rig.toml 解析/序列化 + SKILL.md frontmatter 解析
├── lock/           rig.lock 解析/序列化
├── cache/          全局缓存管理 (~/.rig/cache/)
├── context/        项目扫描 + 上下文规则评估 + 技能推荐
├── platform/       平台适配器 (12 平台的目录同步)
├── bridge/         skills.sh CLI 桥接
├── registry/       已知仓库 + GitHub API 回退 + 搜索
└── util/           SHA-256 哈希 + 日志工具
assets/
└── SKILL.md        内置 rig 技能（同步时注入所有平台）
```

## 开发

```bash
bun install          # 安装依赖
bun run dev          # 开发模式运行
bun run build        # 构建到 dist/
bun run typecheck    # TypeScript 类型检查
bun test             # 运行测试
```

## 故障排查

```bash
# 平台目录为空或过时
rig doctor && rig sync

# 技能下载失败 — 设置 GITHUB_TOKEN 或强制重试
export GITHUB_TOKEN=ghp_xxx
rig sync --force

# rig.lock 不同步
rig sync

# 重置所有内容
rig cache clean && rig sync

# Agent 看不到技能
rig status    # 确认平台检测正确
rig doctor    # 完整诊断
```

## 支持的平台

Claude Code, Cursor, OpenCode, Codex CLI, Windsurf, Gemini CLI, Goose, Roo Code, GitHub Copilot, Cline, Kiro, Amp

## License

MIT
