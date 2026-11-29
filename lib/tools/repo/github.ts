import { z } from "zod";

import { fromPurl } from "./purl";
import type { RepoEcosystem } from "./types";
import { GithubRepoError, type GithubRepoErrorCode } from "./types";

export { GithubRepoError };

const OWNER_REPO = /^[A-Za-z0-9_.-]{1,100}$/;
const MAX_REPO_KB = 50_000;
const MAX_DOWNLOAD_BYTES = 60 * 1024 * 1024;
const TIMEOUT_MS = 15_000;

export type ParsedRepoUrl = { owner: string; repo: string; ref?: string };

const RepoMetaSchema = z.object({
  name: z.string(),
  private: z.boolean(),
  archived: z.boolean().optional(),
  size: z.number(),
  default_branch: z.string(),
});

export type RepoMeta = z.infer<typeof RepoMetaSchema>;

const CommitSchema = z.object({
  sha: z.string().min(40),
});

const SbomSchema = z
  .object({
    sbom: z
      .object({
        packages: z
          .array(
            z.object({
              name: z.string().optional(),
              versionInfo: z.string().optional(),
              externalRefs: z
                .array(
                  z.object({
                    referenceType: z.string(),
                    referenceLocator: z.string(),
                  }),
                )
                .optional(),
            }),
          )
          .optional(),
      })
      .optional(),
  })
  .passthrough();

export type GithubFetch = typeof fetch;

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "ClockZero",
  };
  const token = usableToken();
  if (token && !tokenRejected) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/** The token only if it is one clean value; a mis-pasted multi-line/space value is ignored (never sent, never echoed). */
function usableToken(): string | undefined {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) return undefined;
  if (!/^[A-Za-z0-9_]+$/.test(token)) {
    if (!tokenRejected) console.warn("GITHUB_TOKEN is malformed (spaces, quotes or several lines); ignoring it.");
    tokenRejected = true;
    return undefined;
  }
  return token;
}

/**
 * Set when GitHub answers 401 to our token (bad, expired or mis-pasted GITHUB_TOKEN). Public repos still work
 * unauthenticated (60 req/h instead of 5000), so we drop the token instead of failing every scan.
 * First production deploy 29 Nov: every scan failed instantly with "GitHub upstream error".
 */
let tokenRejected = false;

/** On 401 with a token: stop sending the token for this process and report that a retry is worthwhile. */
function rejectTokenOn401(status: number): boolean {
  if (status !== 401 || tokenRejected || !process.env.GITHUB_TOKEN?.trim()) return false;
  tokenRejected = true;
  console.warn("GITHUB_TOKEN rejected by GitHub (401); continuing without it for public repos.");
  return true;
}

async function fetchJson<T>(
  fetchFn: GithubFetch,
  url: string,
  schema: z.ZodType<T>,
  retry = true,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchFn(url, {
      headers: githubHeaders(),
      signal: controller.signal,
    });
    if (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0") {
      throw new GithubRepoError("rate_limited", "GitHub rate limit exceeded");
    }
    if (rejectTokenOn401(res.status)) {
      return fetchJson(fetchFn, url, schema, retry);
    }
    if (res.status === 404) {
      throw new GithubRepoError("not_found", "Repository not found");
    }
    if (!res.ok) {
      if (retry && res.status >= 500) {
        return fetchJson(fetchFn, url, schema, false);
      }
      throw new GithubRepoError(
        "upstream",
        `GitHub API error ${res.status}`,
      );
    }
    const json: unknown = await res.json();
    return schema.parse(json);
  } catch (err) {
    if (err instanceof GithubRepoError) throw err;
    if (retry) {
      return fetchJson(fetchFn, url, schema, false);
    }
    throw new GithubRepoError(
      "upstream",
      "GitHub request failed", // never carry err.message: it can include request headers
    );
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBuffer(
  fetchFn: GithubFetch,
  url: string,
  retry = true,
): Promise<Buffer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchFn(url, {
      headers: githubHeaders(),
      signal: controller.signal,
    });
    if (rejectTokenOn401(res.status)) {
      return fetchBuffer(fetchFn, url, retry);
    }
    if (res.status === 404) {
      throw new GithubRepoError("not_found", "Resource not found");
    }
    if (!res.ok) {
      if (retry && res.status >= 500) {
        return fetchBuffer(fetchFn, url, false);
      }
      throw new GithubRepoError("upstream", `Download failed ${res.status}`);
    }
    const contentLength = res.headers.get("content-length");
    if (contentLength) {
      const len = parseInt(contentLength, 10);
      if (Number.isFinite(len) && len > MAX_DOWNLOAD_BYTES) {
        throw new GithubRepoError(
          "too_large",
          "Download exceeds 60 MB limit",
        );
      }
    }
    const arr = new Uint8Array(await res.arrayBuffer());
    if (arr.byteLength > MAX_DOWNLOAD_BYTES) {
      throw new GithubRepoError("too_large", "Download exceeds 60 MB limit");
    }
    return Buffer.from(arr);
  } catch (err) {
    if (err instanceof GithubRepoError) throw err;
    if (retry) return fetchBuffer(fetchFn, url, false);
    throw new GithubRepoError(
      "upstream",
      err instanceof Error ? err.message : "Download failed",
    );
  } finally {
    clearTimeout(timer);
  }
}

export function parseRepoUrl(url: string): ParsedRepoUrl {
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    throw new GithubRepoError("invalid_input", "Invalid URL");
  }
  if (u.protocol !== "https:" || u.hostname !== "github.com") {
    throw new GithubRepoError("invalid_input", "Only https://github.com URLs are supported");
  }
  const parts = u.pathname.split("/").filter(Boolean);
  if (parts.length < 2 || parts.length > 4) {
    throw new GithubRepoError("invalid_input", "Invalid GitHub repository path");
  }
  const [owner, repo, maybeTree, ref] = parts;
  if (
    !owner ||
    !repo ||
    !OWNER_REPO.test(owner) ||
    !OWNER_REPO.test(repo) ||
    isOnlyDots(owner) ||
    isOnlyDots(repo)
  ) {
    throw new GithubRepoError("invalid_input", "Invalid owner or repository name");
  }
  if (parts.length === 2) {
    return { owner, repo };
  }
  if (parts.length === 4 && maybeTree === "tree" && ref) {
    if (ref.includes("..")) {
      throw new GithubRepoError("invalid_input", "Invalid ref");
    }
    return { owner, repo, ref };
  }
  throw new GithubRepoError("invalid_input", "Unsupported GitHub URL shape");
}

export async function getRepoMeta(
  owner: string,
  repo: string,
  fetchFn: GithubFetch = fetch,
): Promise<{ meta: RepoMeta; warnings: string[] }> {
  const meta = await fetchJson(
    fetchFn,
    `https://api.github.com/repos/${owner}/${repo}`,
    RepoMetaSchema,
  );
  const warnings: string[] = [];
  if (meta.private) {
    throw new GithubRepoError("private", "Repository is private");
  }
  if (meta.size > MAX_REPO_KB) {
    throw new GithubRepoError(
      "too_large",
      `Repository exceeds ${MAX_REPO_KB} KB limit`,
    );
  }
  if (meta.archived) {
    warnings.push("Repository is archived; investigation may use stale metadata.");
  }
  return { meta, warnings };
}

export async function resolveCommit(
  owner: string,
  repo: string,
  ref: string,
  fetchFn: GithubFetch = fetch,
): Promise<string> {
  const commit = await fetchJson(
    fetchFn,
    `https://api.github.com/repos/${owner}/${repo}/commits/${encodeURIComponent(ref)}`,
    CommitSchema,
  );
  return commit.sha;
}

export async function downloadTarball(
  owner: string,
  repo: string,
  sha: string,
  fetchFn: GithubFetch = fetch,
): Promise<Buffer> {
  return fetchBuffer(
    fetchFn,
    `https://api.github.com/repos/${owner}/${repo}/tarball/${sha}`,
  );
}

export type SbomPackage = {
  purl: string;
  ecosystem: RepoEcosystem;
  name: string;
  version: string;
};

function isOnlyDots(value: string): boolean {
  return /^\.+$/.test(value);
}

export async function getDependencyGraphSbom(
  owner: string,
  repo: string,
  fetchFn: GithubFetch = fetch,
): Promise<SbomPackage[]> {
  try {
    const data = await fetchJson(
      fetchFn,
      `https://api.github.com/repos/${owner}/${repo}/dependency-graph/sbom`,
      SbomSchema,
    );
    const pkgs = data.sbom?.packages ?? [];
    const out: SbomPackage[] = [];
    for (const p of pkgs) {
      const purl = p.externalRefs?.find(
        (r) => r.referenceType === "purl",
      )?.referenceLocator;
      if (!purl) continue;
      const parsed = fromPurl(purl);
      if (!parsed) continue;
      out.push({ purl, ...parsed });
    }
    return out;
  } catch (err) {
    if (err instanceof GithubRepoError && err.code === "not_found") {
      return [];
    }
    return [];
  }
}

export function isGithubRepoErrorCode(
  code: string,
): code is GithubRepoErrorCode {
  return [
    "not_found",
    "private",
    "archived_ok",
    "too_large",
    "rate_limited",
    "upstream",
    "invalid_input",
  ].includes(code);
}