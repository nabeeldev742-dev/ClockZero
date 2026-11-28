import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  callStructured,
  StructuredOutputError,
} from "@/lib/infra/llm-structured";
import { createMapTransport } from "../fixtures/llm/transport";

const base = z.object({ answer: z.string(), n: z.number() });
const refined = base.refine((v) => v.n >= 0, { message: "n must be >= 0" });

describe("callStructured", () => {
  it("returns usage with zero LLM key", async () => {
    const transport = createMapTransport("unit", {
      initial: {
        text: '{"answer":"ok","n":2}',
        inputTokens: 100,
        outputTokens: 20,
      },
    });
    const { output, usage } = await callStructured(base, refined, {
      agentId: "unit",
      modelSlot: "fast",
      system: "test",
      prompt: "go",
      transport,
    });
    expect(output.answer).toBe("ok");
    expect(usage.usd).toBeGreaterThan(0);
  });

  it("fails after failed repair", async () => {
    const transport = createMapTransport("unit", {
      initial: {
        text: '{"answer":"bad","n":-1}',
        inputTokens: 1,
        outputTokens: 1,
      },
      repair: {
        text: '{"answer":"still","n":-2}',
        inputTokens: 1,
        outputTokens: 1,
      },
    });
    await expect(
      callStructured(base, refined, {
        agentId: "unit",
        modelSlot: "fast",
        system: "test",
        prompt: "go",
        transport,
      }),
    ).rejects.toBeInstanceOf(StructuredOutputError);
  });
});