import { describe, expect, it } from "vitest";

import { intelAgent } from "@/lib/agents/intel/agent";
import { StructuredOutputError } from "@/lib/infra/llm-structured";
import { createMapTransport } from "../fixtures/llm/transport";
import { testCtx } from "./helpers";

const valid = {
  claims: [
    {
      type: "KNOWN_EXPLOITED",
      cve: "CVE-2021-44228",
      statement: "CVE listed in CISA KEV (global exploitation).",
      evidenceIds: ["EV-KEV-1"],
      counterEvidenceIds: [],
      openQuestions: [],
      confidence: "high",
    },
    {
      type: "COMPONENT_PRESENT",
      releaseId: "nw-gateway@3.1",
      cve: "CVE-2021-44228",
      statement: "log4j-core matches alert CVE via OSV.",
      evidenceIds: ["EV-SBOM-1", "EV-OSV-1"],
      counterEvidenceIds: [],
      openQuestions: [],
      confidence: "high",
    },
  ],
  releaseSummaries: [
    {
      releaseId: "nw-gateway@3.1",
      summary: "Contains log4j-core 2.14.1; fleet deployed EU-wide.",
    },
  ],
};

describe("intel agent contract", () => {
  it("valid output passes", async () => {
    const transport = createMapTransport("intel", {
      initial: {
        text: JSON.stringify(valid),
        inputTokens: 80,
        outputTokens: 200,
      },
    });
    const result = await intelAgent.run(
      testCtx({ cve: "CVE-2021-44228", releaseIds: ["nw-gateway@3.1"] }, transport),
    );
    expect(result.output.claims[0]?.type).toBe("KNOWN_EXPLOITED");
    expect(result.output.claims[0]?.releaseId).toBeUndefined();
  });

  it("invalid then repair succeeds", async () => {
    const bad = { ...valid, claims: [{ ...valid.claims[0], releaseId: "nw-gateway@3.1" }] };
    const transport = createMapTransport("intel", {
      initial: {
        text: JSON.stringify(bad),
        inputTokens: 50,
        outputTokens: 50,
      },
      repair: {
        text: JSON.stringify(valid),
        inputTokens: 50,
        outputTokens: 80,
      },
    });
    const result = await intelAgent.run(
      testCtx({ cve: "CVE-2021-44228", releaseIds: ["nw-gateway@3.1"] }, transport),
    );
    expect(result.output.claims[0]?.releaseId).toBeUndefined();
  });

  it("invalid twice throws", async () => {
    const bad = { claims: [{ type: "KNOWN_EXPLOITED", releaseId: "x" }] };
    const transport = createMapTransport("intel", {
      initial: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
      repair: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
    });
    await expect(
      intelAgent.run(
        testCtx({ cve: "CVE-2021-44228", releaseIds: ["nw-gateway@3.1"] }, transport),
      ),
    ).rejects.toBeInstanceOf(StructuredOutputError);
  });
});