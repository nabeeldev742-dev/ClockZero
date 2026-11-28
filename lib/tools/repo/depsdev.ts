import { z } from "zod";

import type { IntelCacheStore } from "@/lib/infra/cache";

import { toPurl } from "./purl";
import type { DirectDep, RepoEcosystem, ResolvedDep } from "./types";

const MAX_DIRECT = 40;
const PARALLEL = 8;
const TIMEOUT_MS = 15_000;

const SYSTEM: Record<RepoEcosystem, string> = {
  maven: "MAVEN",
  npm: "NPM",
  pypi: "PYPI",
  go: "GO",
};

const DepsDevResponseSchema = z.object({
  nodes: z.array(
    z.object({
      versionKey: z.object({
        system: z.string(),
        name: z.string(),
        version: z.string(),
      }),
      relation: z.string(),
      errors: z.array(z.unknown()).optional(),
      bundled: z.boolean().optional(),
    }),
  ),
  edges: z
    .array(
      z.object({
        fromNode: z.number(),
        toNode: z.number(),
      }),
    )
    .default([]),
  error: z.string().optional(),
});

export type DepsDevResponse = z.infer<typeof DepsDevResponseSchema>;

export function parseDepsDevResponse(raw: unknown): DepsDevResponse | null {
  const parsed = DepsDevResponseSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data;
}

export type DepsDevFetch = typeof fetch;

function cacheKey(ecosystem: RepoEcosystem, name: string, version: string) {
  return `depsdev:${SYSTEM[ecosystem]}:${name}@${version}`;
}

function depsDevUrl(ecosystem: RepoEcosystem, name: string, version: string) {
  const system = SYSTEM[ecosystem];
  return `https://api.deps.dev/v3/systems/${system}/packages/${encodeURIComponent(name)}/versions/${encodeURIComponent(version)}:dependencies`;
}

async function fetchDeps(
  fetchFn: DepsDevFetch,
  ecosystem: RepoEcosystem,
  name: string,
  version: string,
  warnings: string[],
): Promise<DepsDevResponse | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetchFn(depsDevUrl(ecosystem, name, version), {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const raw: unknown = await res.json();
    const data = parseDepsDevResponse(raw);
    if (!data) {
      warnings.push(`deps.dev invalid response for ${name}@${version}`);
      return null;
    }
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function ecosystemFromSystem(system: string): RepoEcosystem | null {
  const s = system.toUpperCase();
  if (s === "MAVEN") return "maven";
  if (s === "NPM") return "npm";
  if (s === "PYPI") return "pypi";
  if (s === "GO") return "go";
  return null;
}

function buildVia(
  data: DepsDevResponse,
  rootName: string,
  targetName: string,
): string[] {
  const nodes = data.nodes;
  const rootIdx = nodes.findIndex((n) => n.versionKey.name === rootName);
  const targetIdx = nodes.findIndex((n) => n.versionKey.name === targetName);
  if (rootIdx < 0 || targetIdx < 0) return [rootName];

  const adj = new Map<number, number[]>();
  for (const e of data.edges) {
    const list = adj.get(e.fromNode) ?? [];
    list.push(e.toNode);
    adj.set(e.fromNode, list);
  }

  const queue: { idx: number; via: string[] }[] = [
    { idx: rootIdx, via: [rootName] },
  ];
  const seen = new Set<number>([rootIdx]);
  while (queue.length > 0) {
    const { idx, via } = queue.shift()!;
    if (idx === targetIdx) return via;
    for (const next of adj.get(idx) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push({
        idx: next,
        via: [...via, nodes[next]!.versionKey.name],
      });
    }
  }
  return [rootName];
}

export function mapDepsDevResponse(
  data: DepsDevResponse,
  rootDep: DirectDep,
): ResolvedDep[] {
  const out: ResolvedDep[] = [];
  const rootName = rootDep.name;
  for (const node of data.nodes) {
    const eco = ecosystemFromSystem(node.versionKey.system);
    if (!eco) continue;
    if (node.versionKey.name === rootName && node.relation === "SELF") continue;
    const relation =
      node.relation === "SELF" || node.relation === "DIRECT"
        ? "direct"
        : "indirect";
    const via = buildVia(data, rootName, node.versionKey.name);
    out.push({
      ecosystem: eco,
      name: node.versionKey.name,
      version: node.versionKey.version,
      relation,
      via,
    });
  }
  if (!out.some((r) => r.name === rootName)) {
    if (rootDep.version) {
      out.unshift({
        ecosystem: rootDep.ecosystem,
        name: rootName,
        version: rootDep.version,
        relation: "direct",
        via: [rootName],
      });
    }
  }
  return out;
}

export async function resolveTree(
  dep: DirectDep,
  deps: {
    fetch?: DepsDevFetch;
    cache?: IntelCacheStore;
  },
  warnings: string[],
): Promise<ResolvedDep[]> {
  if (!dep.version) {
    warnings.push(`Unresolved direct dependency ${dep.name} (${dep.file}:${dep.line})`);
    return [];
  }
  const fetchFn = deps.fetch ?? fetch;
  const key = cacheKey(dep.ecosystem, dep.name, dep.version);
  if (deps.cache) {
    const hit = await deps.cache.get<unknown>(key);
    if (hit) {
      const data = parseDepsDevResponse(hit);
      if (data) return mapDepsDevResponse(data, dep);
      warnings.push(`deps.dev cached invalid response for ${dep.name}@${dep.version}`);
    }
  }
  const data = await fetchDeps(
    fetchFn,
    dep.ecosystem,
    dep.name,
    dep.version,
    warnings,
  );
  if (!data) {
    if (!warnings.some((w) => w.includes("deps.dev invalid"))) {
      warnings.push(`deps.dev failed for ${dep.name}@${dep.version}`);
    }
    return [
      {
        ecosystem: dep.ecosystem,
        name: dep.name,
        version: dep.version,
        relation: "direct",
        via: [dep.name],
      },
    ];
  }
  await deps.cache?.set(key, data);
  return mapDepsDevResponse(data, dep);
}

export async function resolveForest(
  direct: DirectDep[],
  deps: {
    fetch?: DepsDevFetch;
    cache?: IntelCacheStore;
  },
  warnings: string[],
): Promise<ResolvedDep[]> {
  const resolved: DirectDep[] = direct
    .filter((d) => d.version !== null)
    .slice(0, MAX_DIRECT);
  const skipped = direct.length - resolved.length;
  if (skipped > 0) {
    warnings.push(`${skipped} direct dependencies skipped (no version or cap).`);
  }

  const all: ResolvedDep[] = [];
  let i = 0;
  async function worker() {
    while (i < resolved.length) {
      const idx = i++;
      const dep = resolved[idx]!;
      const tree = await resolveTree(dep, deps, warnings);
      all.push(...tree);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, resolved.length) }, () => worker()),
  );

  const byKey = new Map<string, ResolvedDep>();
  for (const r of all) {
    const key = toPurl(r.ecosystem, r.name, r.version);
    const existing = byKey.get(key);
    if (!existing || r.via.length < existing.via.length) {
      byKey.set(key, r);
    }
  }
  return [...byKey.values()];
}