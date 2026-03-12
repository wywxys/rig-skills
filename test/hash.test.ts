import { describe, expect, it } from "bun:test";
import { sha256Buffer, sha256String } from "../src/util/index.ts";

describe("hash utilities", () => {
  it("produces sha256 hash for string", () => {
    const hash = sha256String("hello world");
    expect(hash).toStartWith("sha256:");
    expect(hash.length).toBeGreaterThan(10);
  });

  it("produces consistent hashes", () => {
    const h1 = sha256String("test content");
    const h2 = sha256String("test content");
    expect(h1).toBe(h2);
  });

  it("produces different hashes for different input", () => {
    const h1 = sha256String("content a");
    const h2 = sha256String("content b");
    expect(h1).not.toBe(h2);
  });

  it("hashes buffer", () => {
    const buf = Buffer.from("hello", "utf-8");
    const hash = sha256Buffer(buf);
    expect(hash).toStartWith("sha256:");
  });
});
