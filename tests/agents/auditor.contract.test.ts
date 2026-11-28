import { describe, expect, it } from "vitest";

import { auditorAgent } from "@/lib/agents/auditor/agent";
import { StructuredOutputError } from "@/lib/infra/llm-structured";
import { createMapTransport } from "../fixtures/llm/transport";
import { testCtx } from "./helpers";

const valid = {
  verdicts: [
    {
      targetId: "CL-KEV-1",
      verdict: "accepted",
      reason: "CVE-level KEV wording is correct.",
    },
  ],
};

describe("auditor agent contract", () => {
  it("valid output passes", async () => {
    const transport = createMapTransport("auditor", {
      initial: { text: JSON.stringify(valid), inputTokens: 60, outputTokens: 40 },
    });
    const result = await auditorAgent.run(
      testCtx(
        {
          scope: "claims",
          items: [
            {
              id: "CL-KEV-1",
              text: "CVE-2021-44228 is known exploited per KEV (global).",
            },
          ],
          evidenceExcerpts: "EV-KEV: listed=true",
        },
        transport,
      ),
    );
    expect(result.output.verdicts[0]?.verdict).toBe("accepted");
  });

  it("invalid then repair succeeds", async () => {
    const bad = { verdicts: [{ targetId: "CL-1", verdict: "maybe" }] };
    const transport = createMapTransport("auditor", {
      initial: { text: JSON.stringify(bad), inputTokens: 5, outputTokens: 5 },
      repair: { text: JSON.stringify(valid), inputTokens: 5, outputTokens: 5 },
    });
    const result = await auditorAgent.run(
      testCtx(
        {
          scope: "claims",
          items: [{ id: "CL-KEV-1", text: "..." }],
          evidenceExcerpts: "",
        },
        transport,
      ),
    );
    expect(result.output.verdicts[0]?.verdict).toBe("accepted");
  });

  it("invalid twice throws", async () => {
    const bad = { verdicts: [] };
    const transport = createMapTransport("auditor", {
      initial: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
      repair: { text: JSON.stringify(bad), inputTokens: 1, outputTokens: 1 },
    });
    await expect(
      auditorAgent.run(
        testCtx(
          { scope: "claims", items: [{ id: "CL-1", text: "x" }], evidenceExcerpts: "" },
          transport,
        ),
      ),
    ).rejects.toBeInstanceOf(StructuredOutputError);
  });
});