import { z } from "zod";

import { fetchJson } from "@/lib/infra/http";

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

export type OsvQueryRow = { purl: string; vulnIds: string[] };

export function vulnMatchesCve(vuln: OsvVuln, alertCve: string): boolean {
  if (vuln.id === alertCve) return true;
  return vuln.aliases?.includes(alertCve) ?? false;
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

  const data: OsvQueryRow[] = purls.map((purl, i) => ({
    purl,
    vulnIds: body.results[i]?.vulns?.map((v) => v.id) ?? [],
  }));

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

export async function osvVuln(
  deps: ToolDeps,
  id: string,
  cve: string,
): Promise<ToolResult<{ id: string; aliases: string[]; affectedRanges: unknown[]; fixedVersions: string[] }>> {
  const cacheKey = `osv:vuln:${id}`;
  let vuln: OsvVuln | null = null;
  let fallbackUsed = false;

  if (!deps.offline) {
    const cached = await deps.cache.get<OsvVuln>(cacheKey);
    if (cached) {
      vuln = cached;
    } else {
      const fetched = await fetchJson(`https://api.osv.dev/v1/vulns/${id}`, {
        schema: OsvVulnSchema,
      });
      if (fetched.ok) {
        vuln = fetched.data;
        await deps.cache.set(cacheKey, vuln);
      } else {
        try {
          vuln = readSnapshot<OsvVuln>(snapshotFileForVulnId(id));
          fallbackUsed = true;
        } catch {
          return {
            ok: false,
            error: "not_found",
            message: `No snapshot for ${id}`,
          };
        }
      }
    }
  } else {
    try {
      vuln = readSnapshot<OsvVuln>(snapshotFileForVulnId(id));
      fallbackUsed = true;
    } catch {
      return {
        ok: false,
        error: "not_found",
        message: `No snapshot for ${id}`,
      };
    }
  }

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