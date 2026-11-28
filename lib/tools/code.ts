import {
  codeSourceForRelease,
  createFilesystemCodeSource,
  type CodeListEntry,
} from "./code-source";

import type { ToolDeps } from "./deps";
import type { ToolResult } from "./types";

export type { CodeListEntry } from "./code-source";

const MAX_SEARCH_HITS = 20;
const MAX_READ_LINES = 80;

function sourceFor(deps: ToolDeps, releaseId: string) {
  if (deps.scenario) return codeSourceForRelease(deps.scenario, releaseId);
  return deps.codeSource ?? createFilesystemCodeSource();
}

export async function codeList(
  deps: ToolDeps,
  releaseId: string,
): Promise<ToolResult<CodeListEntry[]>> {
  const source = sourceFor(deps, releaseId);
  if (!source) {
    return { ok: false, error: "invalid_input", message: "No code source" };
  }
  try {
    const data = await source.list(releaseId);
    return { ok: true, data, evidenceIds: [] };
  } catch {
    return { ok: false, error: "not_found", message: "Release code tree missing" };
  }
}

export async function codeSearch(
  deps: ToolDeps,
  releaseId: string,
  pattern: string,
): Promise<ToolResult<{ path: string; line: number; text: string }[]>> {
  if (pattern.length > 200) {
    return { ok: false, error: "invalid_input", message: "Pattern too long" };
  }
  const source = sourceFor(deps, releaseId);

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
  const list = await codeList(deps, releaseId);
  if (!list.ok) return list;

  for (const file of list.data) {
    const resolved = await source.resolvePath(releaseId, file.path);
    if (!resolved.ok) continue;
    const read = await source.read(releaseId, file.path, 1, 50_000);
    if (!read.ok) continue;
    const content = read.lines.join("\n");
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

export async function codeRead(
  deps: ToolDeps,
  releaseId: string,
  path: string,
  fromLine: number,
  toLine: number,
  cve: string,
): Promise<ToolResult<{ lines: string[] }>> {
  const source = sourceFor(deps, releaseId);

  const resolved = await source.resolvePath(releaseId, path);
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

  const read = await source.read(releaseId, path, fromLine, toLine);
  if (!read.ok) {
    return Promise.resolve({
      ok: false,
      error: "invalid_input",
      message: read.message,
    });
  }

  const productId = releaseId.split("@")[0] ?? releaseId;
  const excerpt = read.lines
    .map((text, i) => `${fromLine + i}: ${text}`)
    .join("\n");

  const sourceMeta = {
    name: "Product source (read-only)",
    retrievedAt: new Date().toISOString(),
    ...(read.permalink ? { url: read.permalink } : {}),
  };

  const evidenceId = deps.sink.add({
    kind: "CODE",
    subject: {
      productId,
      releaseId,
      cve,
    },
    source: sourceMeta,
    excerpt,
    location: { file: path, lines: [fromLine, toLine] },
    reliability: "A",
    simulated: false,
  });

  return Promise.resolve({
    ok: true,
    data: { lines: read.lines },
    evidenceIds: [evidenceId],
  });
}