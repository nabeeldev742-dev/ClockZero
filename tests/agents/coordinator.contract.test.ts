import { describe, expect, it } from "vitest";

import { coordinatorAgent } from "@/lib/agents/coordinator/agent";
import { StructuredOutputError } from "@/lib/infra/llm-structured";
import { loadRecordedTransport } from "../fixtures/llm/transport";
import { createMapTransport } from "../fixtures/llm/transport";
import { testCtx } from "./helpers";

const validJson = JSON.stringify({
  steps: [
    {
      agent: "intel",
      releaseIds: ["nw-gateway@3.1"],
      task: "Intel sweep",
      reason: "Baseline",
    },
  ],
  rationale: "Start intel",
});

describe("coordinator agent contract", () => {
  it("valid fixture passes", async () => {
    const transport = loadRecordedTransport("coordinator", "contract-valid");
    const result = await coordinatorAgent.run(
      testCtx(
        {
          cve: "CVE-2021-44228",
          alertSummary: "Log4Shell",
          portfolioSummary: "3 products",
          runStateSummary: "No claims yet",
          triggers: [],
        },
        transport,
      ),
    );
    expect(result.output.steps[0]?.agent).toBe("intel");
    expect(result.usage.tokensIn).toBeGreaterThan(0);
  });

  it("invalid then repair succeeds", async () => {
    const transport = createMapTransport("coordinator", {
      initial: {
        text: '{"steps":[{"agent":"intel","task":"x","reason":"y"}]}',
        inputTokens: 50,
        outputTokens: 30,
      },
      repair: {
        text: validJson,
        inputTokens: 60,
        outputTokens: 40,
      },
    });
    const result = await coordinatorAgent.run(
      testCtx(
        {
          cve: "CVE-2021-44228",
          alertSummary: "a",
          portfolioSummary: "b",
          runStateSummary: "c",
          triggers: ["auditor needs code quote"],
        },
        transport,
      ),
    );
    expect(result.output.steps[0]?.releaseIds).toEqual(["nw-gateway@3.1"]);
  });

  it("invalid twice throws StructuredOutputError", async () => {
    const transport = createMapTransport("coordinator", {
      initial: {
        text: '{"steps":[{"agent":"engine"}]}',
        inputTokens: 10,
        outputTokens: 10,
      },
      repair: {
        text: '{"steps":[{"agent":"engine"}]}',
        inputTokens: 10,
        outputTokens: 10,
      },
    });
    await expect(
      coordinatorAgent.run(
        testCtx(
          {
            cve: "CVE-2021-44228",
            alertSummary: "a",
            portfolioSummary: "b",
            runStateSummary: "c",
            triggers: [],
          },
          transport,
        ),
      ),
    ).rejects.toBeInstanceOf(StructuredOutputError);
  });
});