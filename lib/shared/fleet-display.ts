import type { EvidenceView } from "./ui-types";

export type FleetEuSummary = {
  total: number;
  countries: string[];
  unitType: string | null;
  hasData: boolean;
};

function parseFleetExcerpt(excerpt: string): {
  total?: number;
  unitType?: string;
  byCountry?: Record<string, number>;
} | null {
  try {
    return JSON.parse(excerpt) as {
      total?: number;
      unitType?: string;
      byCountry?: Record<string, number>;
    };
  } catch {
    return null;
  }
}

/** Sum SIMULATED fleet totals from FLEET evidence for the given releases (UI only). */
export function fleetUnitsForReleases(
  evidence: EvidenceView[],
  releaseIds: string[],
): number {
  let sum = 0;
  for (const releaseId of releaseIds) {
    const ev = evidence.find(
      (e) =>
        e.kind === "FLEET" &&
        (e.subject as { releaseId?: string }).releaseId === releaseId,
    );
    if (!ev) continue;
    try {
      const parsed = JSON.parse(ev.excerpt) as { total?: number };
      sum += typeof parsed.total === "number" ? parsed.total : 0;
    } catch {
      /* ignore malformed excerpt */
    }
  }
  return sum;
}

/** EU fleet roll-up for reportable releases from FLEET evidence excerpts. */
export function fleetEuSummary(
  evidence: EvidenceView[],
  releaseIds: string[],
): FleetEuSummary {
  let total = 0;
  const countries = new Set<string>();
  let unitType: string | null = null;
  let hasData = false;

  for (const releaseId of releaseIds) {
    const ev = evidence.find(
      (e) =>
        e.kind === "FLEET" &&
        (e.subject as { releaseId?: string }).releaseId === releaseId,
    );
    if (!ev) continue;
    const parsed = parseFleetExcerpt(ev.excerpt);
    if (!parsed) continue;
    hasData = true;
    total += typeof parsed.total === "number" ? parsed.total : 0;
    if (parsed.unitType) unitType = parsed.unitType;
    for (const [cc, n] of Object.entries(parsed.byCountry ?? {})) {
      if (typeof n === "number" && n > 0) countries.add(cc);
    }
  }

  return {
    total,
    countries: [...countries].sort(),
    unitType,
    hasData,
  };
}