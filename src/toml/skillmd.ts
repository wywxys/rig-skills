export interface SkillFrontmatter {
  name: string;
  description: string;
  license?: string;
  compatibility?: string;
  metadata?: Record<string, string>;
  "allowed-tools"?: string;
}

export interface ParsedSkillMd {
  frontmatter: SkillFrontmatter;
  body: string;
}

/**
 * Parse a SKILL.md file's YAML frontmatter block.
 * Handles the subset of YAML used by agent skills (string scalars + simple maps).
 */
export function parseSkillFrontmatter(content: string): SkillFrontmatter {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match || !match[1]) {
    return { name: "", description: "" };
  }

  const raw = match[1];
  const result: Record<string, any> = {};

  let currentKey = "";
  let inMetadataBlock = false;
  const metadataMap: Record<string, string> = {};
  let descriptionLines: string[] = [];
  let inMultilineDesc = false;

  const lines = raw.split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";

    // Detect metadata block
    if (/^metadata:\s*$/.test(line)) {
      inMetadataBlock = true;
      inMultilineDesc = false;
      currentKey = "metadata";
      continue;
    }

    // Metadata sub-keys (indented with 2+ spaces)
    if (inMetadataBlock && /^  \S/.test(line)) {
      const subMatch = line.match(/^\s+([^:]+):\s*"?(.+?)"?\s*$/);
      if (subMatch && subMatch[1] && subMatch[2] !== undefined) {
        metadataMap[subMatch[1].trim()] = subMatch[2].trim();
      }
      continue;
    }

    // If we hit a non-indented line after metadata block, exit metadata mode
    if (inMetadataBlock && /^\S/.test(line)) {
      inMetadataBlock = false;
    }

    // Multi-line description continuation (indented with 2+ spaces)
    if (inMultilineDesc && /^  /.test(line)) {
      descriptionLines.push(line.trim());
      continue;
    }
    if (inMultilineDesc && !/^  /.test(line)) {
      inMultilineDesc = false;
    }

    const kvMatch = line.match(/^([a-zA-Z][a-zA-Z0-9-]*):\s*(.*)?$/);
    if (!kvMatch) continue;

    const key = kvMatch[1] ?? "";
    const val = (kvMatch[2] ?? "").trim();

    if (key === "description") {
      if (val) {
        // Could be multi-line (terminated by a next top-level key)
        descriptionLines = [val];
        inMultilineDesc = true;
      }
      currentKey = "description";
    } else {
      inMultilineDesc = false;
      currentKey = key;
      // Remove surrounding quotes
      const cleaned = val.replace(/^["']|["']$/g, "");
      result[key] = cleaned;
    }
  }

  // Commit description
  if (descriptionLines.length > 0) {
    result["description"] = descriptionLines.join(" ");
  }

  if (Object.keys(metadataMap).length > 0) {
    result["metadata"] = metadataMap;
  }

  return {
    name: result["name"] ?? "",
    description: result["description"] ?? "",
    license: result["license"],
    compatibility: result["compatibility"],
    metadata: result["metadata"],
    "allowed-tools": result["allowed-tools"],
  };
}

export function parseSkillMd(content: string): ParsedSkillMd {
  const frontmatter = parseSkillFrontmatter(content);
  const bodyMatch = content.match(/^---\s*\n[\s\S]*?\n---\s*\n([\s\S]*)$/);
  const body = bodyMatch?.[1] ?? content;
  return { frontmatter, body };
}
