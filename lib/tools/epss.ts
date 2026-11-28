import { z } from "zod";

import { fetchJson } from "@/lib/infra/http";

import type { ToolDeps } from "./deps";
import { readSnapshot } from "./snapshots";
import type { ToolResult } from "./types";

const EpssSchema = z.object({
  status: z.string().optional(),
  data: z.array(
    z.object({
      cve: z.string(),
      epss: z.string(),
      percentile: z.string(),
      date: z.string().optional(),
    }),
  ),
});

export type EpssScore = { epss: number; percentile: number; date: string };

export async function epssScore(
  deps: ToolDeps,
  cve: string,
): Promise<ToolResult<EpssScore>> {
  const url = `https://api.first.org/data/v1/epss?cve=${encodeURIComponent(cve)}`;
  let body: z.infer<typeof EpssSchema> | null = null;
  let fallbackUsed = false;

  const cacheKey = `epss:${cve}`;
  if (!deps.offline) {
    const cached = await deps.cache.get<z.infer<typeof EpssSchema>>(cacheKey);
    if (cached) {
      body = cached;
    } else {
      const fetched = await fetchJson(url, { schema: EpssSchema });
      if (fetched.ok) {
        body = fetched.data;
        await deps.cache.set(cacheKey, body);
      } else {
        try {
          body = readSnapshot<z.infer<typeof EpssSchema>>(
            `epss-${cve}.json`,
          );
          fallbackUsed = true;
        } catch {
          return {
            ok: false,
            error: fetched.error,
            message: fetched.message,
          };
        }
      }
    }
  } else {
    body = readSnapshot<z.infer<typeof EpssSchema>>(`epss-${cve}.json`);
    fallbackUsed = true;
  }

  const row = body.data[0];
  if (!row) {
    return { ok: false, error: "not_found", message: "CVE not in EPSS data" };
  }

  const data: EpssScore = {
    epss: Number.parseFloat(row.epss),
    percentile: Number.parseFloat(row.percentile),
    date: row.date ?? new Date().toISOString().slice(0, 10),
  };

  const evidenceId = deps.sink.add({
    kind: "EPSS",
    subject: { cve },
    source: {
      name: "FIRST EPSS",
      url,
      retrievedAt: new Date().toISOString(),
    },
    excerpt: JSON.stringify(data),
    reliability: "C",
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