import { describe, expect, it } from "bun:test";
import { parseSkillFrontmatter, parseSkillMd } from "../src/toml/index.ts";

describe("SKILL.md parser", () => {
  it("parses basic frontmatter", () => {
    const content = `---
name: test-skill
description: A test skill
license: MIT
---

# Test Skill

Body content here.
`;

    const fm = parseSkillFrontmatter(content);
    expect(fm.name).toBe("test-skill");
    expect(fm.description).toBe("A test skill");
    expect(fm.license).toBe("MIT");
  });

  it("parses multi-line description", () => {
    const content = `---
name: rig
description: Rig is the agent skills package manager. Use this skill when the user
  needs to install, sync, or manage AI agent skills.
license: MIT
---

Body content.
`;

    const fm = parseSkillFrontmatter(content);
    expect(fm.name).toBe("rig");
    expect(fm.description).toContain("Rig is the agent skills package manager");
    expect(fm.description).toContain("needs to install");
  });

  it("parses metadata block", () => {
    const content = `---
name: test
description: test desc
metadata:
  author: test-author
  version: "1.0.0"
---

Body.
`;

    const fm = parseSkillFrontmatter(content);
    expect(fm.metadata).toBeDefined();
    expect(fm.metadata?.["author"]).toBe("test-author");
    expect(fm.metadata?.["version"]).toBe("1.0.0");
  });

  it("parseSkillMd separates frontmatter and body", () => {
    const content = `---
name: test
description: A test
---

# Heading

Some body content.
`;

    const parsed = parseSkillMd(content);
    expect(parsed.frontmatter.name).toBe("test");
    expect(parsed.body).toContain("# Heading");
    expect(parsed.body).toContain("Some body content.");
  });

  it("handles missing frontmatter gracefully", () => {
    const content = "# No Frontmatter\n\nJust content.";
    const fm = parseSkillFrontmatter(content);
    expect(fm.name).toBe("");
    expect(fm.description).toBe("");
  });
});
