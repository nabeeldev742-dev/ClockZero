import { describe, expect, it } from "vitest";

import { buildVerdictSentence } from "@/lib/shared/investigation-verdict";
import type { MatrixCellView } from "@/lib/shared/ui-types";

describe("buildVerdictSentence", () => {
  const matrix: MatrixCellView[] = [
    {
      releaseId: "a@1",
      productId: "a",
      vex: "affected",
      decision: "REPORTABLE_CANDIDATE",
      rationale: null,
      severeIncidentFlag: false,
    },
    {
      releaseId: "b@1",
      productId: "b",
      vex: "not_affected",
      decision: "NOT_REPORTABLE",
      rationale: null,
      severeIncidentFlag: false,
    },
  ];

  it("shows progress while investigating", () => {
    expect(
      buildVerdictSentence(matrix, [], "investigating", "CVE-2021-44228"),
    ).toContain("Checking which of your 2 releases");
    expect(
      buildVerdictSentence(matrix, [], "investigating", "CVE-2021-44228"),
    ).toContain("Log4Shell");
  });

  it("summarises when done", () => {
    const s = buildVerdictSentence(
      matrix,
      [
        {
          releaseId: "a@1",
          decision: "REPORTABLE_CANDIDATE",
          ruleRow: 1,
          rationale: "",
          severeIncidentFlag: false,
        },
        {
          releaseId: "b@1",
          decision: "NOT_REPORTABLE",
          ruleRow: 2,
          rationale: "",
          severeIncidentFlag: false,
        },
      ],
      "awaiting_approval",
      "CVE-2021-44228",
    );
    expect(s).toContain("1 release is affected and must be reported");
    expect(s).toContain("1 is safe");
  });
});