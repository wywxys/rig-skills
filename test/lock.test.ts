import { describe, expect, it } from "bun:test";
import type { RigLock } from "../src/lock/index.ts";
import { parseRigLock, serializeRigLock } from "../src/lock/index.ts";

describe("rig.lock parser", () => {
  it("parses a lock file with repo and skill_folder fields", () => {
    const raw = `
[[skill]]
name         = "vercel-react-best-practices"
repo         = "vercel-labs/agent-skills"
skill_folder = "react-best-practices"
version      = "main"
hash         = "sha256:abc123"
source       = "https://raw.githubusercontent.com/vercel-labs/agent-skills/main/skills/react-best-practices/SKILL.md"
activated_by = "explicit"

[[skill]]
name         = "pdf"
repo         = "anthropics/skills"
skill_folder = "pdf"
version      = "main"
hash         = "sha256:def456"
source       = "https://raw.githubusercontent.com/anthropics/skills/main/skills/pdf/SKILL.md"
activated_by = "rule:file=prisma/schema.prisma"
`;

    const lock = parseRigLock(raw);
    expect(lock.skills).toHaveLength(2);
    expect(lock.skills[0]?.name).toBe("vercel-react-best-practices");
    expect(lock.skills[0]?.repo).toBe("vercel-labs/agent-skills");
    expect(lock.skills[0]?.skill_folder).toBe("react-best-practices");
    expect(lock.skills[0]?.version).toBe("main");
    expect(lock.skills[0]?.activated_by).toBe("explicit");
    expect(lock.skills[1]?.repo).toBe("anthropics/skills");
    expect(lock.skills[1]?.activated_by).toBe("rule:file=prisma/schema.prisma");
  });

  it("serializes and re-parses correctly", () => {
    const original: RigLock = {
      skills: [
        {
          name: "react-best-practices",
          repo: "vercel-labs/agent-skills",
          skill_folder: "react-best-practices",
          version: "main",
          hash: "sha256:aaa",
          source: "https://raw.githubusercontent.com/vercel-labs/agent-skills/main/skills/react-best-practices/SKILL.md",
          activated_by: "explicit",
        },
        {
          name: "pdf",
          repo: "anthropics/skills",
          skill_folder: "pdf",
          version: "v1.0.0",
          hash: "sha256:bbb",
          source: "https://raw.githubusercontent.com/anthropics/skills/v1.0.0/skills/pdf/SKILL.md",
          activated_by: "rule:file=test.json",
        },
      ],
    };

    const serialized = serializeRigLock(original);
    const reparsed = parseRigLock(serialized);

    expect(reparsed.skills).toHaveLength(2);
    expect(reparsed.skills[0]?.name).toBe("react-best-practices");
    expect(reparsed.skills[0]?.repo).toBe("vercel-labs/agent-skills");
    expect(reparsed.skills[0]?.skill_folder).toBe("react-best-practices");
    expect(reparsed.skills[1]?.version).toBe("v1.0.0");
    expect(reparsed.skills[1]?.activated_by).toBe("rule:file=test.json");
  });

  it("handles empty lock file", () => {
    const lock = parseRigLock("");
    expect(lock.skills).toHaveLength(0);
  });

  it("handles legacy lock entries without repo/skill_folder (backward compat)", () => {
    const raw = `
[[skill]]
name         = "community/nextjs-skills"
version      = "1.2.3"
hash         = "sha256:abc123"
source       = "https://example.com"
activated_by = "explicit"
`;

    const lock = parseRigLock(raw);
    expect(lock.skills).toHaveLength(1);
    expect(lock.skills[0]?.name).toBe("community/nextjs-skills");
    expect(lock.skills[0]?.repo).toBe("");
    expect(lock.skills[0]?.skill_folder).toBe("community/nextjs-skills");
  });
});
