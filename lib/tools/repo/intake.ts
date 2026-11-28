import type { IntelCacheStore } from "@/lib/infra/cache";

import { resolveForest } from "./depsdev";
import type { DepsDevFetch } from "./depsdev";
import { isRelevantFile } from "./filter";
import {
  downloadTarball,
  getDependencyGraphSbom,
  getRepoMeta,
  parseRepoUrl,
  resolveCommit,
  type GithubFetch,
} from "./github";
import { parseManifests } from "./manifests";
import { filesForRelease, readPortfolio } from "./portfolio";
import { toPurl } from "./purl";
import { extractTarGz } from "./tar";
import type {
  DirectDep,
  IntakeComponent,
  IntakeRelease,
  IntakeResult,
  RepoEcosystem,
} from "./types";

export type RepoIntakeDeps = {
  fetch?: GithubFetch & DepsDevFetch;
  cache?: IntelCacheStore;
};

function mavenNameFromSbom(name: string): string {
  return name.replace(/\//g, ":");
}

function sbomToComponents(
  pkgs: { name: string; version?: string }[],
): IntakeComponent[] {
  const out: IntakeComponent[] = [];
  for (const p of pkgs) {
    if (!p.version) continue;
    const name = p.name.includes(":") ? p.name : mavenNameFromSbom(p.name);
    const eco: RepoEcosystem = name.includes(":")
      ? "maven"
      : name.startsWith("@")
        ? "npm"
        : "maven";
    out.push({
      purl: toPurl(eco, name, p.version),
      ecosystem: eco,
      name,
      version: p.version,
      source: "github-sbom",
      via: [],
    });
  }
  return out;
}

function directToManifestComponents(deps: DirectDep[]): IntakeComponent[] {
  const out: IntakeComponent[] = [];
  for (const d of deps) {
    if (!d.version) continue;
    const source = d.file.endsWith("package-lock.json") ? "lockfile" : "manifest";
    out.push({
      purl: toPurl(d.ecosystem, d.name, d.version),
      ecosystem: d.ecosystem,
      name: d.name,
      version: d.version,
      source,
      file: d.file,
      line: d.line,
      via: [d.name],
    });
  }
  return out;
}

function resolvedToComponents(
  resolved: Awaited<ReturnType<typeof resolveForest>>,
  roots: DirectDep[],
): IntakeComponent[] {
  const rootLines = new Map(
    roots.filter((r) => r.version).map((r) => [r.name, r]),
  );
  return resolved.map((r) => {
    const root = rootLines.get(r.via[0] ?? r.name);
    return {
      purl: toPurl(r.ecosystem, r.name, r.version),
      ecosystem: r.ecosystem,
      name: r.name,
      version: r.version,
      source: "depsdev" as const,
      file: root?.file,
      line: root?.line,
      via: r.via,
    };
  });
}

function mergeComponents(lists: IntakeComponent[][]): IntakeComponent[] {
  const byPurl = new Map<string, IntakeComponent>();
  for (const list of lists) {
    for (const c of list) {
      const prev = byPurl.get(c.purl);
      if (!prev || c.via.length < prev.via.length) {
        byPurl.set(c.purl, c);
      }
    }
  }
  return [...byPurl.values()];
}

export async function intakeRepo(
  input: { url: string; ref?: string },
  deps: RepoIntakeDeps = {},
): Promise<IntakeResult> {
  const fetchFn = deps.fetch ?? fetch;
  const warnings: string[] = [];
  const parsed = parseRepoUrl(input.url);
  const { meta, warnings: metaWarnings } = await getRepoMeta(
    parsed.owner,
    parsed.repo,
    fetchFn,
  );
  warnings.push(...metaWarnings);

  const ref =
    input.ref ?? parsed.ref ?? meta.default_branch;
  const sha = await resolveCommit(parsed.owner, parsed.repo, ref, fetchFn);
  const tarball = await downloadTarball(parsed.owner, parsed.repo, sha, fetchFn);
  const extracted = extractTarGz(tarball, {
    filter: (path) => isRelevantFile(path),
  });

  const portfolio = readPortfolio(
    extracted.files,
    parsed.owner,
    parsed.repo,
    sha,
  );

  const sbomPkgs = await getDependencyGraphSbom(
    parsed.owner,
    parsed.repo,
    fetchFn,
  );

  const releases: IntakeRelease[] = [];
  for (const rel of portfolio.releases) {
    const scoped = filesForRelease(extracted.files, rel.path);
    const direct = parseManifests(scoped);
    const unresolved = direct.filter((d) => d.version === null);
    const resolved = await resolveForest(direct, deps, warnings);
    const components = mergeComponents([
      directToManifestComponents(direct),
      resolvedToComponents(resolved, direct),
      sbomToComponents(sbomPkgs),
    ]);
    releases.push({
      id: rel.id,
      productId: rel.productId,
      version: rel.version,
      path: rel.path,
      components,
      unresolved,
    });
  }

  return {
    owner: parsed.owner,
    repo: parsed.repo,
    sha,
    permalinkBase: `https://github.com/${parsed.owner}/${parsed.repo}/blob/${sha}`,
    files: extracted.files,
    portfolio,
    releases,
    warnings,
  };
}