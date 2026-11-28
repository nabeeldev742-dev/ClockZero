import { describe, expect, it } from "vitest";

import { investigatorAgent } from "@/lib/agents/investigator/agent";
import { StructuredOutputError } from "@/lib/infra/llm-structured";
import { createMapTransport } from "../fixtures/llm/transport";
import { testCtx } from "./helpers";

const valid = {
  claim: {
    type: "EXPOSURE",
    releaseId: "nw-gateway@3.1",
    cve: "CVE-2021-44228",
    statement: "JndiLookup present on gateway request path.",
    vex: "affected",
    evidenceIds: ["EV-CODE-9"],
    counterEvidenceIds: ["EV-ADV-1"],
    openQuestions: [],
    confidence: "medium",
  },
};

describe("investigator agent contract", () => {
  it("valid output passes", async () => {
    const transport = createMapTransport("investigator", {
      initial: {
        text: JSON.stringify(valid),
        inputTokens: 100,
        outputTokens: 150,
      },
    });
    const result = await investigatorAgent.run(
      testCtx(
        {
          cve: "CVE-2021-44228",
          releaseId: "nw-gateway@3.1",
          claimsAndEvidence: "CL-1 COMPONENT_PRESENT",
          supplierAdvisory: "Upgrade log4j",
        },
        transport,
      ),
    );
    expect(result.output.claim.type).toBe("EXPOSURE");
    expect(result.output.claim.vex).toBe("affected");
  });

  it("invalid then repair succeeds", async () => {
    const bad = {
      claim: { ...valid.claim, vex: undefined, type: "EXPOSURE" },
    };
    delete (bad.claim as { vex?: string }).vex;
    const transport = createMapTransport("investigator", {
      initial: { text: JSON.stringify(bad), inputTokens: 10, outputTokens: 10 },
      repair: { text: JSON.stringify(valid), inputTokens: 10, outputTokens: 20 },
    });
    const result = await investigatorAgent.run(
      testCtx(
        {
          cve: "CVE-2021-44228",
          releaseId: "nw-gateway@3.1",
          claimsAndEvidence: "",
          supplierAdvisory: "",
        },
        transport,
      ),
    );
    expect(result.output.claim.vex).toBe("affected");
  });

  it("invalid twice throws", async () => {
    const bad = { claim: { type: "COMPONENT_PRESENT", releaseId: "x", cve: "CVE-1", statement: "s", evidenceIds: ["EV-1"], confidence: "low" } };
    const transport = createMapTransport("investigator", {
      initial: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
      repair: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
    });
    await expect(
      investigatorAgent.run(
        testCtx(
          {
            cve: "CVE-2021-44228",
            releaseId: "nw-gateway@3.1",
            claimsAndEvidence: "",
            supplierAdvisory: "",
          },
          transport,
        ),
      ),
    ).rejects.toBeInstanceOf(StructuredOutputError);
  });
});