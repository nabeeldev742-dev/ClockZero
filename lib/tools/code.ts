import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { parseReleaseId, releaseCodeRoot, resolveReleasePath } from "./code-path";
import type { ToolDeps } from "./deps";
import type { ToolResult } from "./types";

const MAX_SEARCH_HITS = 20;
const MAX_READ_LINES = 80;

export type CodeListEntry = { path: string; bytes: number };

function walk(dir: string, root: string, out: CodeListEntry[]): void {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    const st = statSync(abs);
    if (st.isDirectory()) {
      walk(abs, root, out);
    } else if (st.isFile()) {
      out.push({
        path: relative(root, abs).replace(/\\/g, "/"),
        bytes: st.size,
      });
    }
  }
}

export async function codeList(
  releaseId: string,
): Promise<ToolResult<CodeListEntry[]>> {
  const root = releaseCodeRoot(releaseId);
  if (!root) {
    return { ok: false, error: "invalid_input", message: "Invalid release id" };
  }
  try {
    const data: CodeListEntry[] = [];
    walk(root, root, data);
    return { ok: true, data, evidenceIds: [] };
  } catch {
    return { ok: false, error: "not_found", message: "Release code tree missing" };
  }
}

export async function codeSearch(
  releaseId: string,
  pattern: string,
): Promise<ToolResult<{ path: string; line: number; text: string }[]>> {
  const root = releaseCodeRoot(releaseId);
  if (!root) {
    return { ok: false, error: "invalid_input", message: "Invalid release id" };
  }
  if (pattern.length > 200) {
    return { ok: false, error: "invalid_input", message: "Pattern too long" };
  }

  let re: RegExp;
  try {
    re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  } catch {
    re = new RegExp(
      pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );
  }

  const hits: { path: string; line: number; text: string }[] = [];
  const list = await codeList(releaseId);
  if (!list.ok) return list;

  for (const file of list.data) {
    const resolved = resolveReleasePath(releaseId, file.path);
    if (!resolved.ok) continue;
    const content = readFileSync(resolved.absolute, "utf8");
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (re.test(line) || line.includes(pattern)) {
        hits.push({ path: file.path, line: i + 1, text: line.trim() });
        if (hits.length >= MAX_SEARCH_HITS) {
          return { ok: true, data: hits, evidenceIds: [] };
        }
      }
    }
  }

  return { ok: true, data: hits, evidenceIds: [] };
}

export function codeRead(
  deps: ToolDeps,
  releaseId: string,
  path: string,
  fromLine: number,
  toLine: number,
  cve: string,
): Promise<ToolResult<{ lines: string[] }>> {
  const parsed = parseReleaseId(releaseId);
  if (!parsed) {
    return Promise.resolve({
      ok: false,
      error: "invalid_input",
      message: "Invalid release id",
    });
  }

  const resolved = resolveReleasePath(releaseId, path);
  if (!resolved.ok) {
    return Promise.resolve({
      ok: false,
      error: "invalid_input",
      message: resolved.message,
    });
  }

  if (fromLine < 1 || toLine < fromLine || toLine - fromLine + 1 > MAX_READ_LINES) {
    return Promise.resolve({
      ok: false,
      error: "invalid_input",
      message: `Max ${MAX_READ_LINES} lines per read`,
    });
  }

  const content = readFileSync(resolved.absolute, "utf8");
  const allLines = content.split(/\r?\n/);
  const slice = allLines.slice(fromLine - 1, toLine);
  const excerpt = slice
    .map((text, i) => `${fromLine + i}: ${text}`)
    .join("\n");

  const evidenceId = deps.sink.add({
    kind: "CODE",
    subject: {
      productId: parsed.product,
      releaseId,
      cve,
    },
    source: {
      name: "Product source (read-only)",
      retrievedAt: new Date().toISOString(),
    },
    excerpt,
    location: { file: path, lines: [fromLine, toLine] },
    reliability: "A",
    simulated: false,
  });

  return Promise.resolve({
    ok: true,
    data: { lines: slice },
    evidenceIds: [evidenceId],
  });
}