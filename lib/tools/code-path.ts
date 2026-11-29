import { existsSync, lstatSync, realpathSync } from "node:fs";
import { join, resolve, sep } from "node:path";

// Version must be digits separated by single dots: "@.." would otherwise resolve to data/code itself.
const RELEASE_ID_RE = /^[a-z0-9-]+@\d+(\.\d+)*$/;

export function parseReleaseId(
  releaseId: string,
): { product: string; version: string } | null {
  if (!RELEASE_ID_RE.test(releaseId)) return null;
  const at = releaseId.indexOf("@");
  return {
    product: releaseId.slice(0, at),
    version: releaseId.slice(at + 1),
  };
}

export function releaseCodeRoot(releaseId: string, cwd = process.cwd()): string | null {
  const parsed = parseReleaseId(releaseId);
  if (!parsed) return null;
  return join(cwd, "data", "code", parsed.product, parsed.version);
}

export function resolveReleasePath(
  releaseId: string,
  relativePath: string,
  cwd = process.cwd(),
): { ok: true; absolute: string } | { ok: false; message: string } {
  if (relativePath.includes("\0")) {
    return { ok: false, message: "Path contains NUL byte" };
  }
  if (relativePath.startsWith("/") || /^[A-Za-z]:[\\/]/.test(relativePath)) {
    return { ok: false, message: "Absolute paths are not allowed" };
  }
  if (relativePath.includes("..")) {
    return { ok: false, message: "Path traversal is not allowed" };
  }

  const root = releaseCodeRoot(releaseId, cwd);
  if (!root) {
    return { ok: false, message: "Invalid release id" };
  }

  const resolved = resolve(root, relativePath);
  const rootNorm = resolve(root);
  if (
    resolved !== rootNorm &&
    !resolved.startsWith(rootNorm + sep)
  ) {
    return { ok: false, message: "Path escapes release folder" };
  }

  if (existsSync(resolved) && lstatSync(resolved).isSymbolicLink()) {
    return { ok: false, message: "Symlinks are not allowed" };
  }

  try {
    const real = realpathSync(resolved);
    const realRoot = realpathSync(rootNorm);
    if (real !== realRoot && !real.startsWith(realRoot + sep)) {
      return { ok: false, message: "Resolved path escapes release folder" };
    }
  } catch {
    return { ok: false, message: "Path not found" };
  }

  return { ok: true, absolute: resolved };
}