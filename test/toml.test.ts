import { describe, expect, it } from "bun:test";
import { parseRigToml, serializeRigToml } from "../src/toml/index.ts";

describe("rig.toml parser", () => {
  it("parses a basic rig.toml", () => {
    const raw = `
[project]
name = "test-app"
description = "A test application"

[skills]
requires = [
  "community/nextjs-skills@^1.0",
  "community/testing-skills@latest",
]

[skills.rules]
enable_if_exists = [
  { file = "prisma/schema.prisma", skill = "community/prisma-skills" },
]
disable = [
  "community/nextjs-skills:deployment-guide",
]

[platforms]
targets = ["claude-code", "cursor"]
`;

    const config = parseRigToml(raw);
    expect(config.project.name).toBe("test-app");
    expect(config.project.description).toBe("A test application");
    expect(config.skills.requires).toHaveLength(2);
    expect(config.skills.requires[0]).toBe("community/nextjs-skills@^1.0");
    expect(config.skills.rules?.enable_if_exists).toHaveLength(1);
    expect(config.skills.rules?.enable_if_exists?.[0]?.file).toBe("prisma/schema.prisma");
    expect(config.skills.rules?.disable).toHaveLength(1);
    expect(config.platforms.targets).toEqual(["claude-code", "cursor"]);
  });

  it("handles minimal config", () => {
    const raw = `
[project]
name = "minimal"

[skills]
requires = []

[platforms]
targets = ["claude-code"]
`;

    const config = parseRigToml(raw);
    expect(config.project.name).toBe("minimal");
    expect(config.skills.requires).toHaveLength(0);
    expect(config.platforms.targets).toEqual(["claude-code"]);
  });

  it("serializes and re-parses correctly", () => {
    const original = {
      project: { name: "roundtrip-test", description: "Test roundtrip" },
      skills: {
        requires: ["community/a-skill@1.0.0", "community/b-skill"],
        rules: {
          enable_if_exists: [{ file: "Dockerfile", skill: "community/docker-skills" }],
          disable: ["community/a-skill:section"],
        },
      },
      platforms: { targets: ["claude-code", "cursor", "opencode"] },
    };

    const serialized = serializeRigToml(original);
    const reparsed = parseRigToml(serialized);

    expect(reparsed.project.name).toBe(original.project.name);
    expect(reparsed.skills.requires).toEqual(original.skills.requires);
    expect(reparsed.skills.rules?.enable_if_exists).toEqual(original.skills.rules.enable_if_exists);
    expect(reparsed.skills.rules?.disable).toEqual(original.skills.rules.disable);
    expect(reparsed.platforms.targets).toEqual(original.platforms.targets);
  });
});
