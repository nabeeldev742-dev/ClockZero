import { z } from "zod";

import { fetchJson } from "@/lib/infra/http";

import type { ToolDeps } from "./deps";
import type { ToolResult } from "./types";

const EUVD_BASE = "https://euvdservices.enisa.europa.eu";

const EuvdVulnListSchema = z
  .object({
    items: z
      .array(
        z.object({
          id: z.string().optional(),
          euvdId: z.string().optional(),
          exploited: z.boolean().optional(),
        }),
      )
      .optional(),
  })
  .passthrough();

export type EuvdLookup = {
  euvdId?: string;
  exploited: boolean;
  exploitedSince?: string;
};

export async function euvdLookup(
  deps: ToolDeps,
  cve: string,
): Promise<ToolResult<EuvdLookup>> {
  if (deps.offline) {
    return {
      ok: false,
      error: "unavailable",
      message: "EUVD has no offline snapshot ([R3])",
    };
  }

  const byCveUrl = `${EUVD_BASE}/api/vulnerabilities?text=${encodeURIComponent(cve)}`;
  const res = await fetchJson(byCveUrl, {
    schema: EuvdVulnListSchema,
    init: {
      headers: {
        Accept: "application/json",
        "User-Agent": "ClockZero/0.1 (hackathon demo)",
      },
    },
  });

  if (!res.ok) {
    return {
      ok: false,
      error: "unavailable",
      message: res.status === 403 ? "EUVD HTTP 403" : res.message,
    };
  }

  // The response shape is unverified (EUVD blocked us during development). Only record evidence when the
  // answer is explicit; otherwise report "unavailable" rather than invent "not exploited" ([R3]: never invent data).
  const first = res.data.items?.[0];
  if (!first || typeof first.exploited !== "boolean") {
    return {
      ok: false,
      error: "unavailable",
      message: "EUVD response had no explicit exploited flag for this CVE",
    };
  }
  const data: EuvdLookup = {
    euvdId: first.euvdId ?? first.id,
    exploited: first.exploited,
  };

  const evidenceId = deps.sink.add({
    kind: "EUVD",
    subject: { cve },
    source: {
      name: "ENISA EUVD",
      url: byCveUrl,
      retrievedAt: new Date().toISOString(),
    },
    excerpt: JSON.stringify(data),
    reliability: "A",
    simulated: false,
  });

  return { ok: true, data, evidenceIds: [evidenceId] };
}