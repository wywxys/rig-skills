# Rig — Agent Skills Package Manager

### Product Requirements Document · v1.0 · 2026

| 状态  | 负责人 | 日期     |
| ----- | ------ | -------- |
| Draft | TBD    | Mar 2026 |

---

## 目录

1. [产品概述](#1-产品概述)
2. [目标与成功指标](#2-目标与成功指标)
3. [系统架构](#3-系统架构)
4. [功能规格](#4-功能规格)
5. [用户旅程](#5-用户旅程)
6. [实现路线图](#6-实现路线图)
7. [技术选型](#7-技术选型)
8. [风险与缓解](#8-风险与缓解)
9. [待决事项](#9-待决事项)
10. [附录：关键设计决策](#附录关键设计决策)

---

## 1. 产品概述

### 1.1 命名：Rig

软件名为 **Rig**，取义"索具、装备、装配就绪"。

Rig 的核心隐喻来自航海：出航前船员要把所有索具（rigging）备好，每根绳索各就各位，才能扬帆启动。Rig 对 agent 做的事完全一样——在你开始 coding 前，把所有 skills 装配到位，agent 随时可以出发。

| 维度        | 释义                                         |
| ----------- | -------------------------------------------- |
| Rig（名词） | 索具；钻井平台；一套完整的装备               |
| Rig（动词） | 装配就绪；"rig a ship" = 把船装备好准备出航  |
| CLI 命令    | `rig add` / `rig sync` / `rig suggest`       |
| 品牌感      | 三字母、发音有力、无歧义、无已知主流工具冲突 |

### 1.2 一句话定位

> **Rig 是面向 AI Coding Agent 的 skills 包管理器——统一缓存、声明式配置、上下文感知推荐，一条命令同步到所有 vibe coding 平台。**

### 1.3 背景与问题

随着 AI Coding Agent（Claude Code、Cursor、OpenCode 等）的普及，skills（SKILL.md 格式的指令文件）已成为增强 agent 能力的核心资产。但当前生态存在三大痛点：

- **分散安装**：每个平台各自管理 skills，跨平台同步完全靠手动复制
- **重复下载**：同一个 skill 在多个项目中各存一份，无复用机制
- **上下文盲目**：用户须主动搜索适合当前项目的 skills，agent 拿到的 skills 目录往往过多或过少

### 1.4 目标用户

| 用户类型   | 典型场景                                       |
| ---------- | ---------------------------------------------- |
| 独立开发者 | 一人多项目，想要「开箱即用」的 agent 环境      |
| 小型团队   | 统一 agent 能力基线，避免「每人配置不同」      |
| Power User | 维护私有 skill 库，精细控制各项目的 agent 行为 |

---

## 2. 目标与成功指标

### 2.1 产品目标

1. 让安装和同步 skills 的操作减少到一条命令（`rig sync`）
2. 通过全局缓存消除跨项目重复下载
3. 通过声明式配置文件（`rig.toml`）实现 agent 环境的版本化管理
4. 通过上下文扫描引擎，自动推荐与启停 skills，减少用户手动决策

### 2.2 非目标（v1）

- 不构建 skill 编辑器或创作工具（只管理，不创建）
- 不托管私有 registry（v1 支持指向外部 git/url，不自建服务端）
- 不直接修改 agent 的 system prompt 或配置文件之外的内容

### 2.3 成功指标

| 指标                     | 目标值（v1 发布后 3 个月） |
| ------------------------ | -------------------------- |
| `rig sync` 平均执行时间  | < 2 秒（缓存命中）         |
| 首次安装到完成 sync 时间 | < 60 秒                    |
| 支持的 agent 平台数量    | ≥ 5 个                     |
| GitHub Stars             | ≥ 500                      |
| 社区提交的 skill 包      | ≥ 50 个                    |

---

## 3. 系统架构

### 3.1 整体分层

Rig 由四个层次组成，各层职责清晰、向上封装：

| 层次 | 名称          | 职责                                              |
| ---- | ------------- | ------------------------------------------------- |
| L4   | CLI 交互层    | 解析用户命令，展示友好输出，调用 Core API         |
| L3   | 上下文引擎    | 扫描项目文件，匹配规则，生成激活/禁用决策         |
| L2   | 解析 & 同步层 | 读写 rig.toml / rig.lock，生成 skills 目录        |
| L1   | 缓存层        | 管理全局 `~/.rig/cache`，处理下载、哈希验证、去重 |

### 3.2 文件系统布局

#### 全局缓存（用户级，唯一）

```
~/.rig/
├── cache/                          # 所有已下载 skills，按 owner__name@version 命名
│   ├── vercel-labs__nextjs-skills@1.2.0/
│   └── myorg__python-skills@0.3.1/
├── registry.json                   # 本地 registry 元数据索引
└── config.toml                     # 全局配置（默认 registry、代理等）
```

#### 项目级（每个 workspace）

```
./rig.toml                        # 声明式配置（提交到 git）
./rig.lock                        # 精确锁定版本和哈希（提交到 git）
./.claude/skills/                   # Claude Code（自动管理，勿手动编辑）
./.cursor/rules/                    # Cursor（自动管理，勿手动编辑）
./.opencode/skills/                 # OpenCode（自动管理，勿手动编辑）
```

> ⚠️ **注意**：platforms 目录下的所有文件均由 Rig 自动管理。建议在 `.gitignore` 中忽略这些目录，以 `rig.toml` 作为唯一真相来源。

### 3.3 rig.toml 配置规范

`rig.toml` 是项目的唯一真相来源，包含三个核心区块：

```toml
[project]
name        = "my-saas-app"
description = "Next.js + Supabase SaaS"   # 供上下文引擎和 LLM 推荐使用

[skills]
requires = [
  "vercel-labs/nextjs-skills@^1.0",
  "myorg/supabase-skills",
  "community/testing-skills@latest",
]

[skills.rules]
# 条件激活规则，由上下文引擎在 rig sync 时自动执行
enable_if_exists = [
  { file = "prisma/schema.prisma", skill = "community/prisma-skills" },
  { file = "Dockerfile",           skill = "community/docker-skills"  },
]
disable = [
  # 禁用某个 skill 内的特定章节，精细控制 agent 可见内容
  "vercel-labs/nextjs-skills:deployment-guide",
]

[platforms]
targets = ["claude-code", "cursor", "opencode"]   # 声明同步目标
```

### 3.4 rig.lock 规范

`rig.lock` 由 `rig sync` 自动生成，记录精确版本、来源哈希和激活原因，**不应手动编辑**：

```toml
[[skill]]
name         = "vercel-labs/nextjs-skills"
version      = "1.2.3"
hash         = "sha256:abc123..."
source       = "https://registry.skills.sh/..."
activated_by = "explicit"                       # explicit | rule:<condition>

[[skill]]
name         = "community/prisma-skills"
version      = "0.8.1"
hash         = "sha256:def456..."
source       = "https://registry.skills.sh/..."
activated_by = "rule:file=prisma/schema.prisma"
```

---

## 4. 功能规格

### 4.1 命令行接口（CLI）

| 命令                 | 行为描述                                                        |
| -------------------- | --------------------------------------------------------------- |
| `rig init`           | 扫描项目结构，生成初始 `rig.toml`，提示用户确认推荐的 skills    |
| `rig add <skill>`    | 搜索并添加 skill 到 `rig.toml`，从缓存或网络安装，更新 lockfile |
| `rig remove <skill>` | 从 `rig.toml` 移除，更新 platforms 目录                         |
| `rig sync`           | **核心命令**：读取配置，执行上下文引擎，更新所有 platform 目录  |
| `rig suggest`        | 分析项目上下文，推荐尚未安装的相关 skills                       |
| `rig status`         | 显示当前项目哪些 skills 激活 / 禁用及原因                       |
| `rig search <query>` | 搜索公共 registry 中的 skills                                   |
| `rig cache list`     | 列出全局缓存中所有已下载的 skills 及占用空间                    |
| `rig cache clean`    | 清理未被任何项目引用的缓存条目（零引用回收）                    |

### 4.2 上下文感知引擎

`rig sync` 执行时，上下文引擎按以下流程工作：

```
rig sync
    │
    ├─ 1. 静态扫描
    │      检测 package.json / pyproject.toml / Dockerfile / *.prisma 等标志文件
    │      匹配 rig.toml 中 [skills.rules] 的条件规则
    │
    ├─ 2. 决策合并
    │      requires（显式） + enable_if_exists（条件触发） - disable（禁用）
    │      → 生成最终激活集合
    │
    ├─ 3. Diff 计算
    │      对比当前 platforms 目录，确定需要添加 / 删除的 skills
    │
    ├─ 4. 缓存解析
    │      全局缓存命中 → 软链接 / 复制
    │      缓存未命中 → 下载 → 验证哈希 → 写入缓存 → 复制
    │
    └─ 5. 写入 platforms 目录（幂等，先清空再写入）
```

> 💡 **设计原则**：步骤 1-4 完全离线可用，不依赖网络和 API Key。`rig suggest` 的 LLM 推荐是可选增强，失败不影响主流程。

### 4.3 全局缓存

全局缓存遵循 uv 的设计哲学：同一 skill 同一版本只存储一次，所有项目共享。

- **缓存路径**：`~/.rig/cache/<owner>__<name>@<version>/`
- **每个条目包含**：skill 文件、元数据 JSON、`sha256` 哈希文件
- **安装时**先验证哈希，不匹配则重新下载
- **引用计数**：只有零引用的条目才会被 `rig cache clean` 删除

### 4.4 多平台同步

v1 支持的平台及 skills 写入路径：

| 平台        | skills 写入路径        |
| ----------- | ---------------------- |
| Claude Code | `.claude/skills/`      |
| Cursor      | `.cursor/rules/`       |
| OpenCode    | `.opencode/skills/`    |
| Codex CLI   | `.codex/instructions/` |
| Windsurf    | `.windsurf/rules/`     |

**同步策略**：平台目录完全由 Rig 托管，每次 `sync` 先清空再写入，确保与 `rig.lock` 100% 一致，支持任意时刻幂等重建。

---

## 5. 用户旅程

### 场景 A：新项目初始化

```
开发者 cd 进入 Next.js 项目
    → rig init
    → 工具扫描检测到 Next.js + Prisma
    → 推荐 nextjs-skills、prisma-skills，用户确认
    → 生成 rig.toml + rig.lock
    → 自动执行 sync，写入 .claude/skills/
    → 打开 Claude Code，skills 已就绪
```

### 场景 B：团队新成员入职

```
clone 仓库（rig.toml + rig.lock 已在 git 中）
    → rig sync
    → 读取 lockfile，下载缺失 skills 到本地缓存
    → 所有 platforms 目录更新完毕
    → 与团队其他成员环境完全一致
    → 首次（空缓存）< 30 秒，此后 < 2 秒
```

### 场景 C：动态激活（无感知）

```
开发者新增 Dockerfile
    → rig sync
    → 上下文引擎检测到 Dockerfile 存在
    → 自动激活 docker-skills
    → .claude/skills/ 静默更新
    → 用户感知：skills 目录出现了新条目，无需任何手动操作
```

---

## 6. 实现路线图

### Phase 1 · 核心 CLI（第 1-3 周）

> **目标**：可用的最小产品，能跑通 add → sync → 平台目录更新的完整链路

- CLI 骨架（TypeScript + oclif 或 Rust + clap）
- 全局缓存层：下载、哈希验证、去重
- `rig.toml` 解析（`requires` 区块）
- 基础 `rig sync`：支持 Claude Code + Cursor 两个平台
- `rig add` / `remove` / `cache list` / `cache clean`

### Phase 2 · 配置系统（第 4-7 周）

> **目标**：声明式配置 + Lockfile，agent 环境可版本化

- `rig.lock` 生成与读取
- `[skills.rules]` 条件激活引擎（`enable_if_exists`、`disable`）
- 多平台同步完整支持（5 个平台）
- `rig status` 命令
- `rig init` 交互式初始化

### Phase 3 · 智能推荐（第 8-12 周）

> **目标**：上下文感知，减少用户手动决策

- 静态扫描器：识别主流框架（Next.js、Django、FastAPI、Go、Rust 等 20+ 种）
- `rig suggest`（静态规则版，无需 API Key）
- 可选 LLM 推荐（用户自带 API Key，调用轻量模型，不经过 Rig 服务端）
- registry 元数据缓存与 `rig search`

### Phase 4 · 生态扩展（第 13 周起）

> **目标**：私有团队使用 + 社区生态建设

- 私有 registry 支持（指向自建 git repo 或 S3 bucket）
- skill 版本约束解析（`^`、`~`、`>=`）
- VS Code 插件：可视化展示当前 skills 状态
- 与 skills.sh 公共 registry 深度对接
- `rig publish`：发布 skills 到 registry

---

## 7. 技术选型

| 组件          | 推荐方案                   | 理由                                                 |
| ------------- | -------------------------- | ---------------------------------------------------- |
| CLI 语言      | TypeScript（oclif）        | 起步快、生态成熟、npm 分发简单；若优先性能可选 Rust  |
| 配置格式      | TOML                       | 类 Cargo/uv，比 JSON 可读，比 YAML 语义严格          |
| Lockfile 格式 | TOML                       | 与 `rig.toml` 统一，人类可读，git diff 友好          |
| 缓存实现      | 文件系统 + sha256          | 参考 uv 的 content-addressed 设计，简单可靠          |
| Registry 协议 | 兼容 npm registry REST API | 复用现有基础设施，无需自建服务端                     |
| LLM 调用      | 用户自带 API Key           | 不经过 Rig 服务端，保护隐私，不产生运营成本          |
| 测试策略      | 单元 + 集成测试            | 缓存逻辑和规则引擎单元测试，各平台 sync 路径集成测试 |

---

## 8. 风险与缓解

| 风险                    | 缓解措施                                                      |
| ----------------------- | ------------------------------------------------------------- |
| 各平台 skills 路径变更  | 抽象 platform adapter 层，每个平台独立维护，变更只改 adapter  |
| SKILL.md 标准分裂       | 兼容多种格式，提供转换器；持续跟进社区标准演进                |
| 用户误删 platforms 目录 | `rig sync` 具备幂等性，随时可重建；提供 `rig doctor` 诊断命令 |
| LLM API 调用失败        | LLM 推荐完全可选，失败降级到静态规则，不阻塞主流程            |
| Registry 不稳定         | 本地缓存优先，网络故障时使用缓存继续工作                      |

---

## 9. 待决事项

- **CLI 语言最终选择**：TypeScript vs Rust，取决于团队背景和对启动速度的要求
- **是否自建 Registry**：v1 复用 skills.sh，长期是否独立取决于生态发展
- **skill 间依赖关系**：一个 skill 是否可声明依赖另一个 skill？v1 暂不支持，v2 规划
- **多人协作锁冲突**：多人同时修改 `rig.lock` 的 merge 策略
- **Windows 支持优先级**：v1 以 macOS/Linux 为主，Windows 在 v2 规划

---

## 附录：关键设计决策

### 为什么叫 Rig 而不是 skillsm？

`skillsm` 只是"skills manager"的临时缩写，没有品牌价值。Rig 的优势：

- **动词名词两用**：`rig your agent environment` / "the rig is ready"，语义自洽
- **隐喻准确**：航海装配索具 ↔ 为 agent 装配 skills，出发前一切就位
- **三字母有力**：`rig add`、`rig sync`、`rig suggest`，输入顺手，读起来像指令
- **无文化障碍**：全球开发者均可理解，无歧义

### 为什么对标 uv 而非 npm？

npm 的模型以"每个项目独立安装"为默认，导致大量重复。uv 的核心创新是全局内容寻址缓存 + per-project virtual env。Rig 将同样的思路应用到 skills：全局缓存一份，按需链接到各项目的 platform 目录。磁盘占用和安装速度都有数量级的提升。

### 为什么 platforms 目录对用户隐藏？

降低心智负担是 Rig 的核心设计原则。用户只需关心 `rig.toml`（我要什么），不需要知道 Claude Code 的 skills 放在哪个路径、Cursor 的格式有何不同。这也是 `rig sync` 幂等性设计的基础：平台目录永远是 lockfile 的镜像，可以随时删除重建。

### rig.toml 的护城河

Rig 最大的护城河不是功能，而是 `rig.toml` 成为团队共享的"agent 环境声明文件"——就像 `package.json` 之于 Node，`pyproject.toml` 之于 Python。一旦团队开始把它提交到 git，就建立了一套可复现的 agent 工作环境标准，很难被替换。

---

_— End of Document —_

_Rig PRD v1.0 · Confidential · Internal Use Only_
