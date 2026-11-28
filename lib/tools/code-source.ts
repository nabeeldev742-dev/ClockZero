import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { listRepoFilePaths, readRepoFile } from "@/lib/infra/db/repo-files";

import {
  parseReleaseId,
  releaseCodeRoot,
  resolveReleasePath,
} from "./code-path";
export type CodeListEntry = { path: string; bytes: number };

export type CodeSource = {
  list(releaseId: string): Promise<CodeListEntry[]>;
  read(
    releaseId: string,
    path: string,
    lineFrom: number,
    lineTo: number,
  ): Promise<
    | { ok: true; lines: string[]; permalink?: string }
    | { ok: false; message: string }
  >;
  resolvePath(
    releaseId: string,
    path: string,
  ): Promise<{ ok: true; relative: string } | { ok: false; message: string }>;
};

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

export function createFilesystemCodeSource(): CodeSource {
  return {
    async list(releaseId) {
      const root = releaseCodeRoot(releaseId);
      if (!root) return [];
      try {
        const data: CodeListEntry[] = [];
        walk(root, root, data);
        return data;
      } catch {
        return [];
      }
    },
    async resolvePath(releaseId, path) {
      const resolved = resolveReleasePath(releaseId, path);
      if (!resolved.ok) return { ok: false, message: resolved.message };
      return { ok: true, relative: path };
    },
    async read(releaseId, path, fromLine, toLine) {
      const resolved = resolveReleasePath(releaseId, path);
      if (!resolved.ok) return { ok: false, message: resolved.message };
      const content = readFileSync(resolved.absolute, "utf8");
      const lines = content.split(/\r?\n/).slice(fromLine - 1, toLine);
      return { ok: true, lines };
    },
  };
}

export function createSnapshotCodeSource(input: {
  repoKey: string;
  sha: string;
  releasePathPrefix: string;
  permalinkBase: string;
}): CodeSource {
  const normPrefix = input.releasePathPrefix.replace(/^\/+|\/+$/g, "");
  const allowed = (path: string) => {
    if (path.includes("..") || path.startsWith("/") || path.includes("\0")) {
      return false;
    }
    if (!normPrefix) return true;
    return path === normPrefix || path.startsWith(`${normPrefix}/`);
  };

  return {
    async list(releaseId) {
      void releaseId;
      const paths = await listRepoFilePaths(input.repoKey, input.sha);
      return paths
        .filter(allowed)
        .map((path) => ({ path, bytes: Buffer.byteLength(path, "utf8") }));
    },
    async resolvePath(releaseId, path) {
      void releaseId;
      if (!allowed(path)) {
        return { ok: false, message: "Path outside release prefix" };
      }
      return { ok: true, relative: path };
    },
    async read(releaseId, path, fromLine, toLine) {
      void releaseId;
      if (!allowed(path)) {
        return { ok: false, message: "Path outside release prefix" };
      }
      const content = await readRepoFile(input.repoKey, input.sha, path);
      if (content === null) return { ok: false, message: "File not found" };
      const lines = content.split(/\r?\n/).slice(fromLine - 1, toLine);
      const permalink = `${input.permalinkBase}/${path}#L${fromLine}-L${toLine}`;
      return { ok: true, lines, permalink };
    },
  };
}

export function codeSourceForRelease(
  scenario: {
    kind: "demo" | "repo";
    repo?: { owner: string; repo: string; sha: string; permalinkBase: string };
    releases: { id: string; path?: string }[];
  },
  releaseId: string,
): CodeSource {
  if (scenario.kind === "demo" || !scenario.repo) {
    return createFilesystemCodeSource();
  }
  const rel = scenario.releases.find((r) => r.id === releaseId);
  return createSnapshotCodeSource({
    repoKey: `${scenario.repo.owner}/${scenario.repo.repo}`,
    sha: scenario.repo.sha,
    releasePathPrefix: rel?.path ?? "",
    permalinkBase: scenario.repo.permalinkBase,
  });
}

export function parseReleaseProduct(releaseId: string): string | null {
  return parseReleaseId(releaseId)?.product ?? null;
}