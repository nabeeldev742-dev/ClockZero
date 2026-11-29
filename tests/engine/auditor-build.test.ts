import { describe, expect, it } from "vitest";

import { buildAuditorForReports } from "@/lib/engine/auditor-build";
import type { ClaimRow, EvidenceRow, ReportRow } from "@/lib/engine/types";

const ev = (id: string, excerpt: string): EvidenceRow => ({
  id,
  kind: "CODE",
  subject: {},
  source: { name: "repo.readFile" },
  excerpt,
  reliability: "A",
  simulated: false,
  fallbackUsed: false,
});

describe("buildAuditorForReports evidence selection", () => {
  it("includes evidence named in claim or sentence text, not only claim.evidenceIds", () => {
    const claim = {
      id: "CL-0007",
      agent: "investigator",
      status: "accepted",
      type: "EXPOSURE",
      cve: "CVE-2022-22965",
      releaseId: "r1",
      statement: "EV-0008 shows jar packaging.",
      evidenceIds: ["EV-0001"],
      counterEvidenceIds: ["EV-0009"],
      openQuestions: [],
      confidence: "medium",
    } as unknown as ClaimRow;
    const report = {
      id: "R1",
      kind: "early_warning",
      sentences: [{ id: "S1", text: "No mitigation in EV-0005.", claimIds: ["CL-0007"] }],
      bodyMd: "",
      status: "draft",
    } as unknown as ReportRow;
    const input = buildAuditorForReports(
      [report],
      [claim],
      ["EV-0001", "EV-0005", "EV-0008", "EV-0009", "EV-0099"].map((id) => ev(id, `content of ${id}`)),
    );
    for (const id of ["EV-0001", "EV-0005", "EV-0008", "EV-0009"]) expect(input.evidenceExcerpts).toContain(`[${id}]`);
    expect(input.evidenceExcerpts).not.toContain("[EV-0099]");
  });
});
