import { z } from "zod";

import { fetchJson } from "@/lib/infra/http";

import { BUNDLER_PREFIXES } from "./bundled";
import type { ToolDeps } from "./deps";
import { readSnapshot } from "./snapshots";
import type { ToolResult } from "./types";

const OsvBatchSchema = z.object({
  results: z.array(
    z.object({
      vulns: z.array(z.object({ id: z.string() })).optional(),
    }),
  ),
});

const OsvVulnSchema = z.object({
  id: z.string(),
  aliases: z.array(z.string()).optional(),
  summary: z.string().optional(),
  details: z.string().optional(),
  affected: z
    .array(
      z.object({
        package: z
          .object({
            ecosystem: z.string().optional(),
            name: z.string().optional(),
            purl: z.string().optional(),
          })
          .optional(),
        ranges: z
          .array(
            z.object({
              type: z.string(),
              events: z
                .array(
                  z.object({
                    introduced: z.string().optional(),
                    fixed: z.string().optional(),
                  }),
                )
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

export type OsvVuln = z.infer<typeof OsvVulnSchema>;

/**
 * `matchesAlertCve` is resolved here (advisory id → aliases) so the Intel agent never has to guess
 * whether e.g. GHSA-jfh8-c2jp-5v3q is CVE-2021-44228. `otherVulnIds` are informational only (§9.2 [R3]).
 */
export type OsvQueryRow = {
  purl: string;
  vulnIds: string[];
  matchesAlertCve: boolean;
  alertAdvisoryIds: string[];
  otherVulnIds: string[];
};

export function vulnMatchesCve(vuln: OsvVuln, alertCve: string): boolean {
  if (vuln.id === alertCve) return true;
  if (vuln.aliases?.includes(alertCve)) return true;
  // A bundling framework's own advisory for the bundled copy names the upstream CVE only in its text
  // (GHSA-9qr9-h5gf-34mp for next: "tracked upstream as CVE-2025-55182"). Accepted ONLY for known bundlers.
  const bundlerAdvisory = (vuln.affected ?? []).some((a) =>
    BUNDLER_PREFIXES.has(a.package?.purl?.replace(/@.*$/, "") ?? `pkg:npm/${a.package?.name ?? ""}`),
  );
  return bundlerAdvisory && `${vuln.summary ?? ""} ${vuln.details ?? ""}`.includes(alertCve);
}

function fixedVersions(vuln: OsvVuln): string[] {
  const out: string[] = [];
  for (const aff of vuln.affected ?? []) {
    for (const range of aff.ranges ?? []) {
      for (const ev of range.events ?? []) {
        if (ev.fixed) out.push(ev.fixed);
      }
    }
  }
  return out;
}

export async function osvQuery(
  deps: ToolDeps,
  purls: string[],
  cve: string,
): Promise<ToolResult<OsvQueryRow[]>> {
  if (purls.length === 0) {
    return { ok: true, data: [], evidenceIds: [] };
  }
  if (purls.length > 100) {
    return { ok: false, error: "invalid_input", message: "Batch max 100 purls" };
  }

  const cacheKey = `osv:batch:${purls.join(",")}`;
  let body: z.infer<typeof OsvBatchSchema> | null = null;
  let fallbackUsed = false;

  if (!deps.offline) {
    const cached = await deps.cache.get<z.infer<typeof OsvBatchSchema>>(cacheKey);
    if (cached) {
      body = cached;
    } else {
      const fetched = await fetchJson("https://api.osv.dev/v1/querybatch", {
        schema: OsvBatchSchema,
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            queries: purls.map((purl) => ({ package: { purl } })),
          }),
        },
      });
      if (fetched.ok) {
        body = fetched.data;
        await deps.cache.set(cacheKey, body);
      } else {
        const fromMap = bodyFromPurlMap(purls);
        if (fromMap) {
          body = fromMap;
          fallbackUsed = true;
        } else {
          return {
            ok: false,
            error: fetched.error,
            message: fetched.message,
          };
        }
      }
    }
  } else {
    const fromMap = bodyFromPurlMap(purls);
    if (!fromMap) {
      return {
        ok: false,
        error: "not_found",
        message: "Missing osv-purl-map.json offline snapshot",
      };
    }
    body = fromMap;
    fallbackUsed = true;
  }

  const idsPerPurl = purls.map((_, i) => body.results[i]?.vulns?.map((v) => v.id) ?? []);
  const matching = new Set<string>();
  for (const id of new Set(idsPerPurl.flat())) {
    const loaded = await loadVuln(deps, id);
    if (loaded?.fallbackUsed) fallbackUsed = true;
    if (loaded && vulnMatchesCve(loaded.vuln, cve)) matching.add(id);
  }

  const data: OsvQueryRow[] = purls.map((purl, i) => {
    const vulnIds = idsPerPurl[i] ?? [];
    const alertAdvisoryIds = vulnIds.filter((id) => matching.has(id));
    return {
      purl,
      vulnIds,
      matchesAlertCve: alertAdvisoryIds.length > 0,
      alertAdvisoryIds,
      otherVulnIds: vulnIds.filter((id) => !matching.has(id)),
    };
  });

  const excerpt = JSON.stringify(data, null, 2);
  const evidenceId = deps.sink.add({
    kind: "OSV",
    subject: { cve },
    source: {
      name: "OSV querybatch",
      url: "https://api.osv.dev/v1/querybatch",
      retrievedAt: new Date().toISOString(),
    },
    excerpt,
    reliability: "A",
    simulated: false,
    fallbackUsed: fallbackUsed || undefined,
  });

  return {
    ok: true,
    data,
    evidenceIds: [evidenceId],
    fallbackUsed: fallbackUsed || undefined,
  };
}

function bodyFromPurlMap(
  purls: string[],
): z.infer<typeof OsvBatchSchema> | null {
  try {
    const map = readSnapshot<Record<string, { vulnIds: string[] }>>(
      "osv-purl-map.json",
    );
    return {
      results: purls.map((purl) => ({
        vulns: (map[purl]?.vulnIds ?? []).map((id) => ({ id })),
      })),
    };
  } catch {
    return null;
  }
}

/** Fetch one advisory (cache → live → snapshot), without recording evidence. */
export async function loadVuln(
  deps: Pick<ToolDeps, "offline" | "cache">,
  id: string,
): Promise<{ vuln: OsvVuln; fallbackUsed: boolean } | null> {
  const fromSnapshot = () => {
    try {
      return { vuln: readSnapshot<OsvVuln>(snapshotFileForVulnId(id)), fallbackUsed: true };
    } catch {
      return null;
    }
  };
  if (deps.offline) return fromSnapshot();

  const cacheKey = `osv:vuln:${id}`;
  const cached = await deps.cache.get<OsvVuln>(cacheKey);
  if (cached) return { vuln: cached, fallbackUsed: false };

  const fetched = await fetchJson(
    `https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`,
    { schema: OsvVulnSchema },
  );
  if (fetched.ok) {
    await deps.cache.set(cacheKey, fetched.data);
    return { vuln: fetched.data, fallbackUsed: false };
  }
  return fromSnapshot();
}

export async function osvVuln(
  deps: ToolDeps,
  id: string,
  cve: string,
): Promise<ToolResult<{ id: string; aliases: string[]; affectedRanges: unknown[]; fixedVersions: string[] }>> {
  const loaded = await loadVuln(deps, id);
  if (!loaded) {
    return { ok: false, error: "not_found", message: `No data or snapshot for ${id}` };
  }
  const { vuln, fallbackUsed } = loaded;

  const data = {
    id: vuln.id,
    aliases: vuln.aliases ?? [],
    affectedRanges: vuln.affected ?? [],
    fixedVersions: fixedVersions(vuln),
  };

  const evidenceId = deps.sink.add({
    kind: "OSV",
    subject: { cve },
    source: {
      name: `OSV vuln ${id}`,
      url: `https://api.osv.dev/v1/vulns/${id}`,
      retrievedAt: new Date().toISOString(),
    },
    excerpt: JSON.stringify(data, null, 2),
    reliability: "A",
    simulated: false,
    fallbackUsed: fallbackUsed || undefined,
  });

  return {
    ok: true,
    data,
    evidenceIds: [evidenceId],
    fallbackUsed: fallbackUsed || undefined,
  };
}

function snapshotFileForVulnId(id: string): string {
  const safe = id.replace(/[^a-zA-Z0-9-]/g, "_");
  return `osv-vuln-${safe}.json`;
}