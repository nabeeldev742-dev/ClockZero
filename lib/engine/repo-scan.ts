import { getIntelCache } from "@/lib/infra/cache";
import type { RepoScanFinding, RepoScanResult } from "@/lib/shared/api";
import { BUNDLER_PREFIXES } from "@/lib/tools/bundled";
import { loadKevMap } from "@/lib/tools/kev";
import { loadVuln, type OsvVuln } from "@/lib/tools/osv";
import { intakeRepo, type RepoIntakeDeps } from "@/lib/tools/repo/intake";
import type { IntakeComponent } from "@/lib/tools/repo/types";

const MAX_ADVISORIES = 200; // keeps the scan inside one serverless request (~60 s)
const PARALLEL = 10;

/** CVE ids an OSV advisory stands for. A bundler's advisory (next) also counts CVEs its text names upstream. Pure. */
export function cvesOf(vuln: OsvVuln): string[] {
  const out = new Set<string>();
  for (const id of [vuln.id, ...(vuln.aliases ?? [])]) if (id.startsWith("CVE-")) out.add(id);
  const isBundler = (vuln.affected ?? []).some((a) =>
    BUNDLER_PREFIXES.has(a.package?.purl?.replace(/@.*$/, "") ?? `pkg:npm/${a.package?.name ?? ""}`),
  );
  if (isBundler) {
    for (const m of `${vuln.summary ?? ""} ${vuln.details ?? ""}`.matchAll(/CVE-\d{4}-\d{4,}/g)) out.add(m[0]);
  }
  return [...out];
}

/**
 * Group per-component advisories into KEV findings. Pure (tested): `hits[i]` = advisory ids for `components[i]`.
 */
export function buildFindings(
  components: IntakeComponent[],
  hits: string[][],
  vulns: Map<string, OsvVuln>,
  kev: Map<string, { dateAdded?: string; knownRansomwareCampaignUse?: string }>,
): { exploited: RepoScanFinding[]; otherKnownCves: number } {
  const byCve = new Map<string, RepoScanFinding>();
  const other = new Set<string>();
  components.forEach((c, i) => {
    for (const id of hits[i] ?? []) {
      const vuln = vulns.get(id);
      if (!vuln) continue;
      for (const cve of cvesOf(vuln)) {
        const entry = kev.get(cve);
        if (!entry) {
          other.add(cve);
          continue;
        }
        const f = byCve.get(cve) ?? {
          cve,
          kevDateAdded: entry.dateAdded,
          knownRansomware: entry.knownRansomwareCampaignUse,
          summary: vuln.summary,
          packages: [],
        };
        if (!f.packages.some((p) => p.purl === c.purl)) {
          f.packages.push({ purl: c.purl, file: c.file, line: c.line, via: c.via });
        }
        byCve.set(cve, f);
      }
    }
  });
  for (const cve of byCve.keys()) other.delete(cve);
  // Known ransomware use first (CISA's strongest signal), then most recently added to KEV.
  const ransom = (f: RepoScanFinding) => (f.knownRansomware === "Known" ? 0 : 1);
  const exploited = [...byCve.values()].sort(
    (a, b) => ransom(a) - ransom(b) || (b.kevDateAdded ?? "").localeCompare(a.kevDateAdded ?? ""),
  );
  return { exploited, otherKnownCves: other.size };
}

async function osvBatch(purls: string[]): Promise<string[][]> {
  const out: string[][] = [];
  for (let i = 0; i < purls.length; i += 100) {
    const chunk = purls.slice(i, i + 100);
    const res = await fetch("https://api.osv.dev/v1/querybatch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queries: chunk.map((purl) => ({ package: { purl } })) }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`OSV querybatch HTTP ${res.status}`);
    const body = (await res.json()) as { results?: { vulns?: { id: string }[] }[] };
    for (let j = 0; j < chunk.length; j++) out.push(body.results?.[j]?.vulns?.map((v) => v.id) ?? []);
  }
  return out;
}

/** Free pre-scan of a public repo: intake + OSV + CISA KEV. No LLM calls. */
export async function scanRepo(repoUrl: string, deps: RepoIntakeDeps = {}): Promise<RepoScanResult> {
  const cache = getIntelCache();
  const intake = await intakeRepo({ url: repoUrl }, { cache, ...deps });
  const byPurl = new Map<string, IntakeComponent>();
  for (const rel of intake.releases) for (const c of rel.components) if (!byPurl.has(c.purl)) byPurl.set(c.purl, c);
  const components = [...byPurl.values()];
  const warnings = [...intake.warnings];

  const hits = await osvBatch(components.map((c) => c.purl));
  const ids = [...new Set(hits.flat())];
  if (ids.length > MAX_ADVISORIES) {
    warnings.push(`${ids.length} advisories found; only the first ${MAX_ADVISORIES} were checked against KEV.`);
  }
  const vulns = new Map<string, OsvVuln>();
  const queue = ids.slice(0, MAX_ADVISORIES);
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        const loaded = await loadVuln({ offline: false, cache }, id);
        if (loaded) vulns.set(id, loaded.vuln);
      }
    }),
  );
  const { map: kev } = await loadKevMap({ offline: false, cache });
  const { exploited, otherKnownCves } = buildFindings(components, hits, vulns, kev);

  return {
    owner: intake.owner,
    repo: intake.repo,
    sha: intake.sha,
    permalinkBase: intake.permalinkBase,
    components: components.length,
    exploited,
    otherKnownCves,
    resolutionGaps: intake.releases.reduce((n, r) => n + r.resolutionGaps.length, 0),
    warnings: warnings.slice(0, 10),
  };
}
