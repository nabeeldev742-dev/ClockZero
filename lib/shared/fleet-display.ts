import type { EvidenceView } from "./ui-types";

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