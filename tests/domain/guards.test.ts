import { describe, expect, it } from "vitest";

import { guardClaims, guardReportSentences, type GuardContext } from "@/lib/domain/guards";
import type { ClaimDraft, ReportDraft } from "@/lib/shared/schemas";

function ctx(
  entries: GuardContext["evidenceIndex"] extends Map<string, infer V>
    ? [string, V][]
    : never,
): GuardContext {
  return { evidenceIndex: new Map(entries) };
}

const validExposure: ClaimDraft = {
  type: "EXPOSURE",
  releaseId: "nw-gateway@3.1",
  cve: "CVE-2021-44228",
  statement: "Affected via header.",
  vex: "affected",
  evidenceIds: ["EV-0001"],
  counterEvidenceIds: [],
  openQuestions: [],
  confidence: "high",
};

describe("guards G1–G5", () => {
  it("G1 pass and fail", () => {
    const ok = guardClaims([validExposure], ctx([["EV-0001", { id: "EV-0001", kind: "CODE", simulated: false }]]));
    expect(ok).toHaveLength(0);

    const bad = guardClaims([validExposure], ctx([]));
    expect(bad[0]?.code).toBe("G1_UNKNOWN_EVIDENCE");
  });

  it("G2 pass and fail", () => {
    const kevClaim: ClaimDraft = {
      type: "KNOWN_EXPLOITED",
      cve: "CVE-2021-44228",
      statement: "Listed in KEV.",
      evidenceIds: ["EV-KEV"],
      counterEvidenceIds: [],
      openQuestions: [],
      confidence: "high",
    };
    const pass = guardClaims(
      [kevClaim],
      ctx([["EV-KEV", { id: "EV-KEV", kind: "KEV", simulated: false }]]),
    );
    expect(pass).toHaveLength(0);

    const fail = guardClaims(
      [kevClaim],
      ctx([["EV-KEV", { id: "EV-KEV", kind: "EPSS", simulated: false }]]),
    );
    expect(fail[0]?.code).toBe("G2_EPSS_ONLY");
  });

  it("G3 component_not_present exemption pass and fail", () => {
    const claim: ClaimDraft = {
      ...validExposure,
      vex: "not_affected",
      justification: "component_not_present",
      evidenceIds: ["EV-SBOM"],
    };
    const pass = guardClaims(
      [claim],
      ctx([["EV-SBOM", { id: "EV-SBOM", kind: "SBOM", simulated: false }]]),
    );
    expect(pass).toHaveLength(0);

    const fail = guardClaims(
      [claim],
      ctx([["EV-SBOM", { id: "EV-SBOM", kind: "CODE", simulated: false }]]),
    );
    expect(fail[0]?.code).toBe("G3_UNJUSTIFIED_NOT_AFFECTED");
  });

  it("G3 other justification requires CODE", () => {
    const claim: ClaimDraft = {
      ...validExposure,
      vex: "not_affected",
      justification: "vulnerable_code_not_present",
      evidenceIds: ["EV-SBOM"],
    };
    const fail = guardClaims(
      [claim],
      ctx([["EV-SBOM", { id: "EV-SBOM", kind: "SBOM", simulated: false }]]),
    );
    expect(fail[0]?.code).toBe("G3_UNJUSTIFIED_NOT_AFFECTED");

    const pass = guardClaims(
      [claim],
      ctx([["EV-SBOM", { id: "EV-SBOM", kind: "CODE", simulated: false }]]),
    );
    expect(pass).toHaveLength(0);
  });

  it("G4 pass and fail", () => {
    const claim: ClaimDraft = {
      type: "PRODUCT_EXPLOITATION",
      releaseId: "nw-gateway@3.1",
      cve: "CVE-2021-44228",
      statement: "Exploited.",
      evidenceIds: ["EV-INC"],
      counterEvidenceIds: [],
      openQuestions: [],
      confidence: "high",
    };
    const pass = guardClaims(
      [claim],
      ctx([
        [
          "EV-INC",
          { id: "EV-INC", kind: "INCIDENT", simulated: true, releaseId: "nw-gateway@3.1" },
        ],
      ]),
    );
    expect(pass).toHaveLength(0);

    const fail = guardClaims(
      [claim],
      ctx([
        [
          "EV-INC",
          { id: "EV-INC", kind: "INCIDENT", simulated: true, releaseId: "nw-gateway@3.2" },
        ],
      ]),
    );
    expect(fail[0]?.code).toBe("G4_RELEASE_MISMATCH");
  });

  it("G5 pass and fail", () => {
    const report: ReportDraft = {
      kind: "early_warning",
      sentences: [
        { id: "S1", text: "SIMULATED incident observed.", claimIds: ["CL-1"] },
      ],
    };
    const claims = new Map([["CL-1", { evidenceIds: ["EV-INC"] }]]);
    const pass = guardReportSentences(
      report,
      claims,
      ctx([["EV-INC", { id: "EV-INC", kind: "INCIDENT", simulated: true }]]),
    );
    expect(pass).toHaveLength(0);

    const badReport: ReportDraft = {
      kind: "early_warning",
      sentences: [{ id: "S2", text: "Incident observed.", claimIds: ["CL-1"] }],
    };
    const fail = guardReportSentences(
      badReport,
      claims,
      ctx([["EV-INC", { id: "EV-INC", kind: "INCIDENT", simulated: true }]]),
    );
    expect(fail[0]?.code).toBe("G5_SIMULATED_UNLABELLED");
  });
});