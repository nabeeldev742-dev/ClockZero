import { latestReports } from "./reports";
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
    scenario === "log4shell"
      ? LOG4SHELL
      : scenario === "no-false-alarm"
        ? NO_FALSE_ALARM
        : null;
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

  // §16.3 golden VEX (accepted, non-superseded EXPOSURE claim per release).
  const GOLDEN_VEX: Record<string, string> =
    scenario === "log4shell"
      ? {
          "nw-gateway@3.1": "affected",
          "nw-gateway@3.2": "fixed",
          "nw-servicetool@1.4": "not_affected/inline_mitigations_already_exist",
          "nw-servicetool@1.5": "not_affected/component_not_present",
          "nw-portal@2.0": "not_affected/component_not_present",
          "nw-portal@2.1": "not_affected/component_not_present",
        }
      : {
          "nw-portal@2.0": "under_investigation",
          "nw-portal@2.1": "fixed",
          "nw-gateway@3.1": "not_affected/component_not_present",
          "nw-gateway@3.2": "not_affected/component_not_present",
          "nw-servicetool@1.4": "not_affected/component_not_present",
          "nw-servicetool@1.5": "not_affected/component_not_present",
        };
  for (const [releaseId, want] of Object.entries(GOLDEN_VEX)) {
    const c = snapshot.claims.find(
      (x) =>
        x.type === "EXPOSURE" &&
        x.releaseId === releaseId &&
        x.status === "accepted",
    );
    const got = c
      ? c.justification
        ? `${c.vex}/${c.justification}`
        : `${c.vex}`
      : "missing";
    if (got !== want)
      errors.push(`${releaseId} VEX: expected ${want}, got ${got}`);
  }

  const toolCalls = (agent: string) =>
    snapshot.events.filter(
      (e) => e.kind === "tool.called" && e.agent === agent,
    );
  const current = latestReports(snapshot);
  const reports = current.length;
  // Every sentence of every current draft must have an Auditor verdict (§16.3).
  const audited = new Set(snapshot.verdicts.map((v) => v.targetId));
  const unaudited = current
    .flatMap((r) => r.sentences)
    .filter((s) => !audited.has(s.id));
  if (unaudited.length > 0)
    errors.push(`${unaudited.length} report sentences were never audited`);

  if (scenario === "log4shell") {
    // "Real agents, not prompts" proofs (CURSOR_PLAN).
    if (toolCalls("intel").length === 0)
      errors.push("Intel made no tool calls of its own");
    const gw31Reads = toolCalls("investigator").filter(
      (e) =>
        (e.payload as { args?: { releaseId?: string } }).args?.releaseId ===
        "nw-gateway@3.1",
    );
    if (gw31Reads.length < 2)
      errors.push(
        `Investigator made ${gw31Reads.length} tool calls on nw-gateway@3.1 (need ≥ 2)`,
      );
    if (snapshot.events.filter((e) => e.kind === "plan.created").length < 2) {
      errors.push("No re-plan: expected ≥ 2 plan.created events");
    }
    const gw31 = snapshot.decisions.find(
      (d) => d.releaseId === "nw-gateway@3.1",
    );
    if (!gw31?.severeIncidentFlag)
      errors.push("nw-gateway@3.1 severeIncidentFlag not set after INC-0007");
    if (reports < 3) errors.push(`Expected 3 reports, got ${reports}`);
  } else {
    if (toolCalls("investigator").length > 0)
      errors.push("Investigator ran in scenario B (should be skipped)");
    if (reports !== 1)
      errors.push(`Expected only the user advisory, got ${reports} reports`);
  }

  if (scenario === "log4shell") {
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
    // A real rejection: a non-accepted Auditor verdict or a guard rejection (an accepted verdict does not count).
    const rejected = snapshot.events.some(
      (e) =>
        e.kind === "guard.rejected" ||
        (e.kind === "audit.verdict" &&
          (e.payload as { verdict?: string }).verdict !== "accepted"),
    );
    if (!rejected)
      errors.push("Expected at least one Auditor or guard rejection");
  }

  return { ok: errors.length === 0, errors };
}
