import { createHash } from "crypto";
import { readFileSync } from "fs";

export function sha256File(filePath: string): string {
  const content = readFileSync(filePath);
  return sha256Buffer(content);
}

export function sha256Buffer(buf: Buffer | Uint8Array): string {
  const hash = createHash("sha256");
  hash.update(buf);
  return "sha256:" + hash.digest("hex");
}

export function sha256String(str: string): string {
  const hash = createHash("sha256");
  hash.update(str, "utf-8");
  return "sha256:" + hash.digest("hex");
}
