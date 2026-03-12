import { existsSync } from "fs";
import { join } from "path";
import type { PlatformName } from "../config/index.ts";

export type DetectedPlatform = PlatformName | "unknown";

/**
 * Detect which AI agent platform is currently active, based on:
 * 1. Known environment variables set by each platform
 * 2. Platform-specific directories in the project root
 */
export function detectCurrentPlatform(cwd: string): DetectedPlatform {
  // --- Environment variable detection ---
  // Claude Code
  if (process.env["CLAUDE_CODE_ENTRYPOINT"] || process.env["CLAUDE_CODE"]) {
    return "claude-code";
  }

  // Cursor
  if (process.env["CURSOR_SESSION"] || process.env["CURSOR_TRACE_ID"] || process.env["CURSOR_EDITOR"]) {
    return "cursor";
  }

  // OpenCode
  if (process.env["OPENCODE_SESSION"] || process.env["OPENCODE"]) {
    return "opencode";
  }

  // Codex CLI
  if (process.env["OPENAI_CODEX"] || process.env["CODEX_CLI"]) {
    return "codex";
  }

  // Windsurf (Codeium)
  if (process.env["WINDSURF_SESSION"] || process.env["CODEIUM_API_KEY"]) {
    return "windsurf";
  }

  // Gemini CLI
  if (process.env["GEMINI_CLI"] || process.env["GOOGLE_GENAI_API_KEY"]) {
    return "gemini-cli";
  }

  // Goose
  if (process.env["GOOSE_SESSION"] || process.env["GOOSE"]) {
    return "goose";
  }

  // Roo Code
  if (process.env["ROO_SESSION"] || process.env["ROO_CODE"]) {
    return "roo";
  }

  // GitHub Copilot
  if (process.env["GITHUB_COPILOT"] || process.env["COPILOT_AGENT"]) {
    return "github-copilot";
  }

  // Cline
  if (process.env["CLINE_SESSION"] || process.env["CLINE"]) {
    return "cline";
  }

  // Kiro
  if (process.env["KIRO_SESSION"] || process.env["KIRO_CLI"]) {
    return "kiro";
  }

  // Amp
  if (process.env["AMP_SESSION"] || process.env["AMP"]) {
    return "amp";
  }

  // --- Directory-based detection (project has a platform config dir) ---
  if (existsSync(join(cwd, ".claude"))) return "claude-code";
  if (existsSync(join(cwd, ".cursor"))) return "cursor";
  if (existsSync(join(cwd, ".opencode"))) return "opencode";
  if (existsSync(join(cwd, ".codex"))) return "codex";
  if (existsSync(join(cwd, ".windsurf"))) return "windsurf";
  if (existsSync(join(cwd, ".gemini"))) return "gemini-cli";
  if (existsSync(join(cwd, ".goose"))) return "goose";
  if (existsSync(join(cwd, ".roo"))) return "roo";
  if (existsSync(join(cwd, ".agents"))) return "github-copilot";
  if (existsSync(join(cwd, ".cline"))) return "cline";
  if (existsSync(join(cwd, ".kiro"))) return "kiro";
  if (existsSync(join(cwd, ".amp"))) return "amp";

  return "unknown";
}

export function formatPlatformName(platform: DetectedPlatform): string {
  const names: Record<string, string> = {
    "claude-code": "Claude Code",
    cursor: "Cursor",
    opencode: "OpenCode",
    codex: "Codex CLI",
    windsurf: "Windsurf",
    "gemini-cli": "Gemini CLI",
    goose: "Goose",
    roo: "Roo Code",
    "github-copilot": "GitHub Copilot",
    cline: "Cline",
    kiro: "Kiro",
    amp: "Amp",
    unknown: "Unknown",
  };
  return names[platform] ?? platform;
}
