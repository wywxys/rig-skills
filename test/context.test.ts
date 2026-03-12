import { describe, expect, it } from "bun:test";
import { parseRepoRef, parseSkillRef, scanProjectContext } from "../src/context/index.ts";

describe("context engine", () => {
  describe("parseSkillRef (legacy)", () => {
    it("parses name@version", () => {
      const ref = parseSkillRef("community/nextjs-skills@^1.0");
      expect(ref.name).toBe("community/nextjs-skills");
      expect(ref.version).toBe("^1.0");
    });

    it("parses name only (defaults to latest)", () => {
      const ref = parseSkillRef("community/nextjs-skills");
      expect(ref.name).toBe("community/nextjs-skills");
      expect(ref.version).toBe("latest");
    });

    it("handles scoped names with @", () => {
      const ref = parseSkillRef("myorg/my-skills@2.0.0");
      expect(ref.name).toBe("myorg/my-skills");
      expect(ref.version).toBe("2.0.0");
    });
  });

  describe("parseRepoRef", () => {
    it("parses owner/repo", () => {
      const ref = parseRepoRef("vercel-labs/agent-skills");
      expect(ref.owner).toBe("vercel-labs");
      expect(ref.repo).toBe("agent-skills");
      expect(ref.ref).toBe("main");
      expect(ref.skill).toBeUndefined();
    });

    it("parses owner/repo:skill", () => {
      const ref = parseRepoRef("anthropics/skills:pdf");
      expect(ref.owner).toBe("anthropics");
      expect(ref.repo).toBe("skills");
      expect(ref.skill).toBe("pdf");
      expect(ref.ref).toBe("main");
    });

    it("parses owner/repo@ref", () => {
      const ref = parseRepoRef("vercel-labs/agent-skills@v1.2.0");
      expect(ref.owner).toBe("vercel-labs");
      expect(ref.repo).toBe("agent-skills");
      expect(ref.ref).toBe("v1.2.0");
      expect(ref.skill).toBeUndefined();
    });

    it("parses owner/repo:skill@ref", () => {
      const ref = parseRepoRef("anthropics/skills:pdf@v2.0");
      expect(ref.owner).toBe("anthropics");
      expect(ref.repo).toBe("skills");
      expect(ref.skill).toBe("pdf");
      expect(ref.ref).toBe("v2.0");
    });

    it("throws on invalid input without owner/repo format", () => {
      expect(() => parseRepoRef("just-a-name")).toThrow("Invalid skill reference");
    });
  });

  describe("scanProjectContext", () => {
    it("detects frameworks from marker files", () => {
      // This test uses the actual project dir which has package.json and tsconfig.json
      const detected = scanProjectContext(process.cwd());
      expect(detected).toContain("nodejs");
      expect(detected).toContain("typescript");
    });
  });
});
