import { readFileSync } from "node:fs";
import { join } from "node:path";
import { and, eq } from "drizzle-orm";

import { fleet, releases } from "@/lib/infra/db/schema";

import type { ToolDeps } from "./deps";
import type { ToolResult } from "./types";

export type FleetCount = {
  total: number;
  unitType: string;
  byCountry: Record<string, number>;
};

export async function fleetCount(
  deps: ToolDeps,
  releaseId: string,
  cve: string,
): Promise<ToolResult<FleetCount & { note?: string }>> {
  if (
    deps.scenario?.kind === "repo" &&
    (!deps.scenario.fleet || deps.scenario.fleet.length === 0)
  ) {
    return {
      ok: true,
      data: { total: 0, unitType: "devices", byCountry: {}, note: "no fleet data" },
      evidenceIds: [],
    };
  }

  if (deps.offline) {
    const file = JSON.parse(
      readFileSync(join(process.cwd(), "data", "fleet.json"), "utf8"),
    ) as {
      releases: {
        releaseId: string;
        unitType: string;
        byCountry: Record<string, number>;
        total: number;
      }[];
    };
    const row = file.releases.find((r) => r.releaseId === releaseId);
    if (!row) {
      return { ok: false, error: "not_found", message: "Release not in fleet.json" };
    }
    const data: FleetCount = {
      total: row.total,
      unitType: row.unitType,
      byCountry: row.byCountry,
    };
    const productId = releaseId.split("@")[0] ?? releaseId;
    const evidenceId = deps.sink.add({
      kind: "FLEET",
      subject: { productId, releaseId, cve },
      source: {
        name: "fleet.json (offline)",
        retrievedAt: new Date().toISOString(),
      },
      excerpt: JSON.stringify(data),
      reliability: "S",
      simulated: true,
      fallbackUsed: true,
    });
    return {
      ok: true,
      data,
      evidenceIds: [evidenceId],
      fallbackUsed: true,
    };
  }

  const rel = await deps.db
    .select()
    .from(releases)
    .where(eq(releases.id, releaseId))
    .limit(1);
  const release = rel[0];
  if (!release) {
    return { ok: false, error: "not_found", message: "Release not found" };
  }

  const rows = await deps.db
    .select()
    .from(fleet)
    .where(and(eq(fleet.releaseId, releaseId), eq(fleet.orgId, deps.orgId)));

  if (rows.length === 0) {
    return { ok: false, error: "not_found", message: "No fleet rows" };
  }

  const byCountry: Record<string, number> = {};
  let total = 0;
  const unitType = rows[0]?.unitType ?? "devices";
  for (const r of rows) {
    byCountry[r.country] = r.units;
    total += r.units;
  }

  const data: FleetCount = { total, unitType, byCountry };
  const evidenceId = deps.sink.add({
    kind: "FLEET",
    subject: { productId: release.productId, releaseId, cve },
    source: {
      name: "ClockZero synthetic fleet",
      retrievedAt: new Date().toISOString(),
    },
    excerpt: JSON.stringify(data),
    reliability: "S",
    simulated: true,
  });

  return { ok: true, data, evidenceIds: [evidenceId] };
}