import { describe, expect, it } from "vitest";

import { verifierAgent } from "@/lib/agents/verifier/agent";
import { StructuredOutputError } from "@/lib/infra/llm-structured";
import { createMapTransport } from "../fixtures/llm/transport";
import { testCtx } from "./helpers";

const valid = {
  claim: {
    type: "REMEDIATION",
    releaseId: "nw-gateway@3.1",
    cve: "CVE-2021-44228",
    statement: "Upgrade log4j-core to 2.17.1 clears alert CVE on OSV.",
    evidenceIds: ["EV-OSV-2"],
    counterEvidenceIds: [],
    openQuestions: ["Other 2026 CVEs remain on 2.17.1 — informational only."],
    confidence: "high",
  },
  targetPurl: "pkg:maven/org.apache.logging.log4j/log4j-core@2.17.1",
  changeSummary: "Bump log4j-core from 2.14.1 to 2.17.1 in gateway build.",
  verification: {
    V1_advisory_rescan: "pass",
    V2_build: "not_verified",
    V3_regression: "not_verified",
    V4_fleet_rollout: "not_verified",
  },
  openQuestions: ["Other open advisories on target version noted in OSV."],
};

describe("verifier agent contract", () => {
  it("valid output passes", async () => {
    const transport = createMapTransport("verifier", {
      initial: { text: JSON.stringify(valid), inputTokens: 70, outputTokens: 120 },
    });
    const result = await verifierAgent.run(
      testCtx(
        {
          cve: "CVE-2021-44228",
          releaseId: "nw-gateway@3.1",
          componentPurl: "pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1",
          contextNotes: "Affected release",
        },
        transport,
      ),
    );
    expect(result.output.verification.V1_advisory_rescan).toBe("pass");
  });

  it("invalid then repair succeeds", async () => {
    const bad = {
      ...valid,
      verification: { V1_advisory_rescan: "pass", V2_build: "pass" },
    };
    const transport = createMapTransport("verifier", {
      initial: { text: JSON.stringify(bad), inputTokens: 5, outputTokens: 5 },
      repair: { text: JSON.stringify(valid), inputTokens: 5, outputTokens: 5 },
    });
    const result = await verifierAgent.run(
      testCtx(
        {
          cve: "CVE-2021-44228",
          releaseId: "nw-gateway@3.1",
          componentPurl: "pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1",
          contextNotes: "",
        },
        transport,
      ),
    );
    expect(result.output.verification.V2_build).toBe("not_verified");
  });

  it("invalid twice throws", async () => {
    const bad = { claim: { type: "REMEDIATION" } };
    const transport = createMapTransport("verifier", {
      initial: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
      repair: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
    });
    await expect(
      verifierAgent.run(
        testCtx(
          {
            cve: "CVE-2021-44228",
            releaseId: "nw-gateway@3.1",
            componentPurl: "x",
            contextNotes: "",
          },
          transport,
        ),
      ),
    ).rejects.toBeInstanceOf(StructuredOutputError);
  });
});