import { describe, expect, it } from "vitest";

import { evaluate, releaseDecisionInput } from "@/lib/domain/decision";
import type { DecisionInput } from "@/lib/domain/rulebooks/cra";
import { CRA_RULES } from "@/lib/domain/rulebooks/cra";
import type { ClaimRecord, VexStatus } from "@/lib/shared/schemas";

const VEX_VALUES: (VexStatus | null)[] = [
  null,
  "affected",
  "not_affected",
  "fixed",
  "under_investigation",
];

function expectedRow(input: DecisionInput): number {
  for (const rule of CRA_RULES) {
    if (rule.matches(input)) return rule.row;
  }
  return 0;
}

describe("evaluate — exhaustive 20 combinations", () => {
  for (const e2 of [false, true]) {
    for (const vex of VEX_VALUES) {
      for (const e4 of [false, true]) {
        const input: DecisionInput = { e2, vex, e4 };
        it(`e2=${e2} vex=${String(vex)} e4=${e4} → row ${expectedRow(input)}`, () => {
          const out = evaluate(input);
          expect(out.ruleRow).toBe(expectedRow(input));
          if (input.vex === "not_affected" && input.e4) {
            expect(out.decision).toBe("CONFLICT");
          }
          if (input.e2 && input.vex === "affected") {
            expect(out.decision).toBe("REPORTABLE_CANDIDATE");
            expect(out.severeIncidentFlag).toBe(input.e4);
          }
          if (!input.e2 && input.vex === "affected" && input.e4) {
            expect(out.severeIncidentFlag).toBe(true);
          }
        });
      }
    }
  }
});

describe("releaseDecisionInput", () => {
  const base: ClaimRecord[] = [
    {
      id: "CL-0001",
      type: "KNOWN_EXPLOITED",
      cve: "CVE-2021-44228",
      status: "accepted",
      evidenceIds: ["EV-0001"],
    },
    {
      id: "CL-0002",
      type: "COMPONENT_PRESENT",
      cve: "CVE-2021-44228",
      releaseId: "nw-gateway@3.1",
      status: "accepted",
      evidenceIds: ["EV-0002"],
    },
    {
      id: "CL-0003",
      type: "KNOWN_EXPLOITED",
      cve: "CVE-2021-44228",
      status: "rejected",
      evidenceIds: ["EV-0003"],
    },
  ];

  it("e2 true when KEV accepted and component present", () => {
    const input = releaseDecisionInput(base, "nw-gateway@3.1", "CVE-2021-44228");
    expect(input.e2).toBe(true);
  });

  it("e2 false when KEV accepted but no E1 for release", () => {
    const input = releaseDecisionInput(base, "nw-portal@2.0", "CVE-2021-44228");
    expect(input.e2).toBe(false);
  });

  it("ignored rejected KNOWN_EXPLOITED", () => {
    const onlyRejected: ClaimRecord[] = [
      {
        id: "CL-0003",
        type: "KNOWN_EXPLOITED",
        cve: "CVE-2021-44228",
        status: "rejected",
        evidenceIds: ["EV-0003"],
      },
      {
        id: "CL-0002",
        type: "COMPONENT_PRESENT",
        cve: "CVE-2021-44228",
        releaseId: "nw-gateway@3.1",
        status: "accepted",
        evidenceIds: ["EV-0002"],
      },
    ];
    expect(
      releaseDecisionInput(onlyRejected, "nw-gateway@3.1", "CVE-2021-44228").e2,
    ).toBe(false);
  });
});