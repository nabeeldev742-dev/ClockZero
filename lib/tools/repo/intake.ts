import type { IntelCacheStore } from "@/lib/infra/cache";

import { fetchManagedVersions, resolveForest } from "./depsdev";
import type { DepsDevFetch } from "./depsdev";
import { isRelevantFile } from "./filter";
import {
  downloadTarball,
  getDependencyGraphSbom,
  getRepoMeta,
  GithubRepoError,
  parseRepoUrl,
  resolveCommit,
  type GithubFetch,
  type SbomPackage,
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
} from "./types";

export type RepoIntakeDeps = {
  fetch?: GithubFetch & DepsDevFetch;
  cache?: IntelCacheStore;
};

function sbomToComponents(pkgs: SbomPackage[]): IntakeComponent[] {
  return pkgs.map((p) => ({
    purl: p.purl,
    ecosystem: p.ecosystem,
    name: p.name,
    version: p.version,
    source: "github-sbom" as const,
    via: [],
  }));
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

/**
 * Apply a BOM's managed versions to resolved Maven packages (managed version wins, as in Maven/Gradle), then keep
 * one entry per package name. Pure; exported for tests.
 */
export function alignToManaged(
  resolved: Awaited<ReturnType<typeof resolveForest>>,
  managed: Map<string, string>,
): Awaited<ReturnType<typeof resolveForest>> {
  if (managed.size === 0) return resolved;
  const byName = new Map<string, (typeof resolved)[number]>();
  for (const r of resolved) {
    const version = r.ecosystem === "maven" ? (managed.get(r.name) ?? r.version) : r.version;
    const aligned = { ...r, version };
    const prev = byName.get(r.name);
    if (!prev || aligned.via.length < prev.via.length) byName.set(r.name, aligned);
  }
  return [...byName.values()];
}

/**
 * One entry per purl. An entry that points at a build file line wins (it becomes a clickable permalink in the
 * evidence), then the shorter dependency path. Live check 29 Nov: GitHub-SBOM entries (no file, via []) used to win
 * and the pom.xml:LINE evidence was lost. Exported for tests.
 */
export function mergeComponents(lists: IntakeComponent[][]): IntakeComponent[] {
  const rank = (c: IntakeComponent) => (c.file ? 0 : 1_000) + c.via.length;
  const byPurl = new Map<string, IntakeComponent>();
  for (const list of lists) {
    for (const c of list) {
      const prev = byPurl.get(c.purl);
      if (!prev || rank(c) < rank(prev)) {
        byPurl.set(c.purl, c);
      }
    }
  }
  return [...byPurl.values()];
}

/** Maven deps declared without a version take the BOM's managed version, as Maven/Gradle do. Pure. */
export function applyManaged(group: DirectDep[], managed: Map<string, string>): DirectDep[] {
  return group.map((d) =>
    d.version === null && d.ecosystem === "maven" && managed.has(d.name)
      ? { ...d, version: managed.get(d.name)! }
      : d,
  );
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
  if (extracted.error) {
    // Fail clearly instead of continuing with zero files ("no dependencies found" would be misleading).
    throw new GithubRepoError("too_large", `Repository archive rejected: ${extracted.error}`);
  }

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
    const { direct, excludedDevOrTest, springBootByFile } = parseManifests(scoped);
    const warningsBefore = warnings.length;

    // Resolve each build file on its own (a repo may carry Maven AND Gradle builds on different versions) and
    // align its transitive versions to the BOM that file uses, as the real build tool would.
    const perFile: IntakeComponent[][] = [];
    const unresolved: DirectDep[] = [];
    for (const file of [...new Set(direct.map((d) => d.file))]) {
      const bootVersion = springBootByFile[file];
      const managed = bootVersion
        ? await fetchManagedVersions(
            "org.springframework.boot:spring-boot-dependencies",
            bootVersion,
            deps,
            warnings,
          )
        : new Map<string, string>();
      const group = applyManaged(direct.filter((d) => d.file === file), managed);
      unresolved.push(...group.filter((d) => d.version === null));
      const resolved = alignToManaged(await resolveForest(group, deps, warnings), managed);
      perFile.push(directToManifestComponents(group), resolvedToComponents(resolved, group));
    }
    const components = mergeComponents([...perFile, sbomToComponents(sbomPkgs)]);
    const resolutionGaps = [
      ...unresolved.map((d) => `${d.name}: no exact version (${d.file}:${d.line})`),
      ...warnings
        .slice(warningsBefore)
        .filter((w) => w.startsWith("deps.dev failed") || w.includes("skipped (no version or cap)")),
    ];
    releases.push({
      id: rel.id,
      productId: rel.productId,
      version: rel.version,
      path: rel.path,
      components,
      unresolved,
      excludedDevOrTest,
      resolutionGaps,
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