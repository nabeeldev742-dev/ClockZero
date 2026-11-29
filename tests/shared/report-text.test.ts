import { describe, expect, it } from "vitest";

import { reportToMarkdown } from "@/lib/shared/report-text";
import type { ClaimView } from "@/lib/shared/ui-types";

describe("reportToMarkdown", () => {
  const claims: ClaimView[] = [
    {
      id: "CL-0001",
      agent: "intel",
      type: "KNOWN_EXPLOITED",
      cve: "CVE-2021-44228",
      statement: "KEV lists exploitation.",
      evidenceIds: ["EV-1"],
      counterEvidenceIds: [],
      status: "accepted",
      confidence: "high",
    },
    {
      id: "CL-0002",
      agent: "investigator",
      type: "EXPOSURE",
      cve: "CVE-2021-44228",
      releaseId: "nw-gateway@3.1",
      statement: "Log4j present.",
      evidenceIds: ["EV-2"],
      counterEvidenceIds: [],
      status: "accepted",
      confidence: "high",
    },
  ];

  it("groups sentences and lists claim ids in footer", () => {
    const md = reportToMarkdown(
      {
        status: "draft",
        sentences: [
          {
            id: "S1",
            text: "CVE-2021-44228 is actively exploited.",
            claimIds: ["CL-0001"],
          },
          {
            id: "S2",
            text: "Release nw-gateway@3.1 is affected.",
            claimIds: ["CL-0002"],
          },
        ],
      },
      {
        cve: "CVE-2021-44228",
        productOrRelease: "nw-gateway@3.1",
        generatedAt: "2026-11-28T10:00:00.000Z",
        status: "draft",
        kind: "early_warning",
      },
      claims,
    );

    expect(md).toContain("# CRA early warning — CVE-2021-44228");
    expect(md).toContain("## Exploitation");
    expect(md).toContain("## Finding");
    expect(md).toContain("CL-0001, CL-0002");
    expect(md).toContain("not legal advice");
  });
});