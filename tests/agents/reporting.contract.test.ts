import { describe, expect, it } from "vitest";

import { reportingAgent } from "@/lib/agents/reporting/agent";
import { StructuredOutputError } from "@/lib/infra/llm-structured";
import { createMapTransport } from "../fixtures/llm/transport";
import { testCtx } from "./helpers";

const valid = {
  reports: [
    {
      kind: "user_advisory",
      sentences: [
        {
          id: "S-1",
          text: "SIMULATED fleet: 1200 units in DE may need upgrade.",
          claimIds: ["CL-REM-1"],
        },
      ],
    },
  ],
};

describe("reporting agent contract", () => {
  it("valid output passes", async () => {
    const transport = createMapTransport("reporting", {
      initial: { text: JSON.stringify(valid), inputTokens: 90, outputTokens: 140 },
    });
    const result = await reportingAgent.run(
      testCtx(
        {
          cve: "CVE-2021-44228",
          hasReportableRelease: false,
          acceptedClaimsBlock: "CL-REM-1 remediation",
          decisionsBlock: "NOT_REPORTABLE",
          clocksBlock: "n/a",
          fleetBlock: "SIMULATED counts",
        },
        transport,
      ),
    );
    expect(result.output.reports[0]?.kind).toBe("user_advisory");
  });

  it("invalid then repair succeeds", async () => {
    const bad = {
      reports: [
        {
          kind: "user_advisory",
          sentences: [{ id: "S-1", text: "No cites", claimIds: [] }],
        },
      ],
    };
    const transport = createMapTransport("reporting", {
      initial: { text: JSON.stringify(bad), inputTokens: 5, outputTokens: 5 },
      repair: { text: JSON.stringify(valid), inputTokens: 5, outputTokens: 5 },
    });
    const result = await reportingAgent.run(
      testCtx(
        {
          cve: "CVE-2021-44228",
          hasReportableRelease: false,
          acceptedClaimsBlock: "",
          decisionsBlock: "",
          clocksBlock: "",
          fleetBlock: "",
        },
        transport,
      ),
    );
    expect(result.output.reports[0]?.sentences[0]?.claimIds).toEqual(["CL-REM-1"]);
  });

  it("invalid twice throws", async () => {
    const bad = { reports: [] };
    const transport = createMapTransport("reporting", {
      initial: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
      repair: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
    });
    await expect(
      reportingAgent.run(
        testCtx(
          {
            cve: "CVE-2021-44228",
            hasReportableRelease: false,
            acceptedClaimsBlock: "",
            decisionsBlock: "",
            clocksBlock: "",
            fleetBlock: "",
          },
          transport,
        ),
      ),
    ).rejects.toBeInstanceOf(StructuredOutputError);
  });
});