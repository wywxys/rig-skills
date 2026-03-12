import { describe, expect, it } from "bun:test";
import { searchKnownRepos, KNOWN_REPOS } from "../src/registry/index.ts";

describe("registry", () => {
  it("searchKnownRepos finds by repo name", () => {
    const results = searchKnownRepos("vercel");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]?.repo).toContain("vercel");
  });

  it("searchKnownRepos finds by tag", () => {
    const results = searchKnownRepos("react");
    expect(results.length).toBeGreaterThan(0);
  });

  it("searchKnownRepos finds by description keyword", () => {
    const results = searchKnownRepos("video");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0]?.repo).toContain("remotion");
  });

  it("searchKnownRepos returns empty for no match", () => {
    const results = searchKnownRepos("zzz-nonexistent-zzz");
    expect(results).toHaveLength(0);
  });

  it("KNOWN_REPOS has entries", () => {
    expect(KNOWN_REPOS.length).toBeGreaterThan(0);
    expect(KNOWN_REPOS[0]?.repo).toBeDefined();
    expect(KNOWN_REPOS[0]?.description).toBeDefined();
    expect(KNOWN_REPOS[0]?.tags.length).toBeGreaterThan(0);
  });
});
