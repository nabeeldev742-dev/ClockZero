import type { ReportRow, RunSnapshot } from "./types";

/**
 * The current draft per report kind. A re-draft adds a new row; the newest is the one whose `report.drafted`
 * event has the highest seq (rows created in this step count as newest). Older drafts stay as history.
 */
export function latestReports(
  snap: Pick<RunSnapshot, "reports" | "events">,
  newReports: ReportRow[] = [],
): ReportRow[] {
  const seqOf = new Map<string, number>();
  for (const e of snap.events) {
    const id = (e.payload as { reportId?: string }).reportId;
    if (e.kind === "report.drafted" && id) seqOf.set(id, e.seq);
  }
  const byKind = new Map<string, { r: ReportRow; seq: number }>();
  for (const [r, seq] of [
    ...snap.reports.map((r) => [r, seqOf.get(r.id) ?? 0] as const),
    ...newReports.map((r) => [r, Number.MAX_SAFE_INTEGER] as const),
  ]) {
    const cur = byKind.get(r.kind);
    if (!cur || seq > cur.seq) byKind.set(r.kind, { r, seq });
  }
  return [...byKind.values()].map((x) => x.r);
}
