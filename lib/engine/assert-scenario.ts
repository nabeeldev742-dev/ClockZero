import type { RunSnapshot } from "./types";

const LOG4SHELL: Record<string, string> = {
  "nw-gateway@3.1": "REPORTABLE_CANDIDATE",
  "nw-gateway@3.2": "NOT_REPORTABLE",
  "nw-servicetool@1.4": "NOT_REPORTABLE_CONTESTED",
  "nw-servicetool@1.5": "NOT_REPORTABLE",
  "nw-portal@2.0": "NOT_REPORTABLE",
  "nw-portal@2.1": "NOT_REPORTABLE",
};

const NO_FALSE_ALARM: Record<string, string> = {
  "nw-portal@2.0": "NOT_REPORTABLE",
  "nw-portal@2.1": "NOT_REPORTABLE",
  "nw-gateway@3.1": "NOT_REPORTABLE",
  "nw-gateway@3.2": "NOT_REPORTABLE",
  "nw-servicetool@1.4": "NOT_REPORTABLE",
  "nw-servicetool@1.5": "NOT_REPORTABLE",
};

export type AssertResult = { ok: boolean; errors: string[] };

export function assertScenario(
  scenario: string,
  snapshot: RunSnapshot,
  opts?: { requireReplan?: boolean; requireKev?: boolean },
): AssertResult {
  const errors: string[] = [];
  const expected =
    scenario === "log4shell" ? LOG4SHELL : scenario === "no-false-alarm" ? NO_FALSE_ALARM : null;
  if (!expected) {
    return { ok: false, errors: [`Unknown scenario ${scenario}`] };
  }

  for (const [releaseId, decision] of Object.entries(expected)) {
    const row = snapshot.decisions.find((d) => d.releaseId === releaseId);
    if (!row || row.decision !== decision) {
      errors.push(
        `${releaseId}: expected ${decision}, got ${row?.decision ?? "missing"}`,
      );
    }
  }

  if (opts?.requireKev && scenario === "log4shell") {
    const kev = snapshot.claims.find(
      (c) =>
        c.type === "KNOWN_EXPLOITED" &&
        c.status === "accepted" &&
        c.releaseId === undefined,
    );
    if (!kev) errors.push("Missing accepted CVE-level KNOWN_EXPLOITED claim");
  }

  if (scenario === "log4shell" && !snapshot.run.awarenessAt) {
    errors.push("awareness_at should be set");
  }
  if (scenario === "no-false-alarm" && snapshot.run.awarenessAt) {
    errors.push("awareness_at should be null in scenario B");
  }

  if (opts?.requireReplan) {
    const replan = snapshot.events.some((e) => e.kind === "replan.triggered");
  const rejected =
      snapshot.events.some((e) => e.kind === "audit.verdict" || e.kind === "guard.rejected");
    if (!replan && !rejected) {
      errors.push("Expected at least one rejection or replan trigger in timeline");
    }
  }

  return { ok: errors.length === 0, errors };
}