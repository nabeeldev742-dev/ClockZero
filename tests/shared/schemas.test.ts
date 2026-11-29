import { describe, expect, it } from "vitest";

import { ClaimDraft, ClaimDraftBase } from "@/lib/shared/schemas";

describe("ClaimDraft refine [R3]", () => {
  it("KNOWN_EXPLOITED without releaseId passes", () => {
    const raw = {
      type: "KNOWN_EXPLOITED" as const,
      cve: "CVE-2021-44228",
      statement: "KEV lists exploitation.",
      evidenceIds: ["EV-1"],
      counterEvidenceIds: [],
      openQuestions: [],
      confidence: "high" as const,
    };
    expect(ClaimDraftBase.safeParse(raw).success).toBe(true);
    expect(ClaimDraft.safeParse(raw).success).toBe(true);
  });

  it("KNOWN_EXPLOITED with releaseId fails refine", () => {
    const bad = {
      type: "KNOWN_EXPLOITED" as const,
      releaseId: "nw-gateway@3.1",
      cve: "CVE-2021-44228",
      statement: "Bad.",
      evidenceIds: ["EV-1"],
      counterEvidenceIds: [],
      openQuestions: [],
      confidence: "high" as const,
    };
    expect(ClaimDraft.safeParse(bad).success).toBe(false);
  });
});