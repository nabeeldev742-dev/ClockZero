import type { ClaimRecord, VexStatus } from "@/lib/shared/schemas";

import {
  CRA_RULES,
  type DecisionInput,
  type DecisionOutput,
} from "./rulebooks/cra";

export type { DecisionInput, DecisionOutput } from "./rulebooks/cra";

export function evaluate(input: DecisionInput): DecisionOutput {
  for (const rule of CRA_RULES) {
    if (rule.matches(input)) {
      return {
        decision: rule.decision,
        ruleRow: rule.row,
        rationale: rule.rationale,
        severeIncidentFlag:
          rule.severeIncidentFlag === "e4"
            ? input.e4
            : rule.severeIncidentFlag === true,
      };
    }
  }
  return {
    decision: "NEEDS_HUMAN_DECISION",
    ruleRow: 0,
    rationale: "No decision table row matched.",
    severeIncidentFlag: false,
  };
}

export function escalate(releaseId: string): DecisionOutput {
  return {
    decision: "NEEDS_HUMAN_DECISION",
    ruleRow: 0,
    rationale: `Re-plan limit reached for ${releaseId}`,
    severeIncidentFlag: false,
  };
}

export function releaseDecisionInput(
  claims: ClaimRecord[],
  releaseId: string,
  alertCve?: string,
): DecisionInput {
  const accepted = claims.filter((c) => c.status === "accepted");
  const cveFilter = alertCve;

  const hasKnownExploited =
    accepted.some(
      (c) =>
        c.type === "KNOWN_EXPLOITED" &&
        (cveFilter === undefined || c.cve === cveFilter),
    ) &&
    accepted.some(
      (c) =>
        c.type === "COMPONENT_PRESENT" &&
        c.releaseId === releaseId &&
        (cveFilter === undefined || c.cve === cveFilter),
    );

  const exposure = accepted.find(
    (c) => c.type === "EXPOSURE" && c.releaseId === releaseId,
  );
  const vex: VexStatus | null = exposure?.vex ?? null;

  const e4 = accepted.some(
    (c) => c.type === "PRODUCT_EXPLOITATION" && c.releaseId === releaseId,
  );

  return { e2: hasKnownExploited, vex, e4 };
}