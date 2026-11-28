import { createHash } from "node:crypto";

import { generateText } from "ai";
import type { LanguageModel } from "ai";
import { z } from "zod";

import {
  MAX_OUTPUT_TOKENS,
  PRICE_PER_MTOK,
  type ModelSlot,
} from "@/lib/infra/llm-core";

export class StructuredOutputError extends Error {
  readonly code = "structured_output_failed" as const;

  constructor(
    message: string,
    public readonly zodIssues?: z.ZodIssue[],
  ) {
    super(message);
    this.name = "StructuredOutputError";
  }
}

export type StructuredUsage = {
  tokensIn: number;
  tokensOut: number;
  usd: number;
};

export type StructuredTransport = (req: {
  agentId: string;
  inputHash: string;
  phase: "initial" | "repair";
}) => Promise<{ text: string; inputTokens: number; outputTokens: number }>;

export type CallStructuredOptions = {
  modelSlot: ModelSlot;
  system: string;
  prompt: string;
  agentId?: string;
  model?: LanguageModel;
  transport?: StructuredTransport;
};

export function structuredInputHash(
  agentId: string,
  system: string,
  prompt: string,
): string {
  return createHash("sha256")
    .update(`${agentId}\0${system}\0${prompt}`)
    .digest("hex")
    .slice(0, 16);
}

function schemaHint(unrefined: z.ZodType): string {
  return JSON.stringify(z.toJSONSchema(unrefined), null, 0);
}

function stripCodeFences(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
}

function estimateUsd(
  slot: ModelSlot,
  tokensIn: number,
  tokensOut: number,
): number {
  const price = PRICE_PER_MTOK[slot];
  return (
    (tokensIn / 1_000_000) * price.input +
    (tokensOut / 1_000_000) * price.output
  );
}

async function oneGenerate(
  model: LanguageModel,
  slot: ModelSlot,
  system: string,
  prompt: string,
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const { text, usage } = await generateText({
    model,
    system,
    prompt,
    temperature: 0,
    maxOutputTokens: MAX_OUTPUT_TOKENS[slot],
  });
  return {
    text,
    inputTokens: usage?.inputTokens ?? 0,
    outputTokens: usage?.outputTokens ?? 0,
  };
}

export async function callStructured<T>(
  unrefinedSchema: z.ZodType<T>,
  refinedSchema: z.ZodType<T>,
  options: CallStructuredOptions,
): Promise<{ output: T; usage: StructuredUsage }> {
  const agentId = options.agentId ?? "structured";
  const baseSystem = `${options.system}\n\nReturn ONLY a JSON object, no prose, no code fences. Schema shape:\n${schemaHint(unrefinedSchema)}`;

  let tokensIn = 0;
  let tokensOut = 0;

  const runPhase = async (
    phase: "initial" | "repair",
    prompt: string,
  ): Promise<string> => {
    if (options.transport) {
      const hash = structuredInputHash(agentId, baseSystem, prompt);
      const res = await options.transport({ agentId, inputHash: hash, phase });
      tokensIn += res.inputTokens;
      tokensOut += res.outputTokens;
      return res.text;
    }
    if (!options.model) {
      throw new StructuredOutputError(
        "callStructured requires transport or model (no live calls in tests)",
      );
    }
    const res = await oneGenerate(
      options.model,
      options.modelSlot,
      baseSystem,
      prompt,
    );
    tokensIn += res.inputTokens;
    tokensOut += res.outputTokens;
    return res.text;
  };

  let text = await runPhase("initial", options.prompt);
  let parsed: z.ZodSafeParseResult<T>;
  try {
    parsed = refinedSchema.safeParse(JSON.parse(stripCodeFences(text)));
  } catch {
    parsed = refinedSchema.safeParse(null);
  }

  if (!parsed.success) {
    const repairPrompt = `${options.prompt}\n\nYour previous JSON failed validation:\n${JSON.stringify(parsed.error.issues, null, 2)}\n\nFix and return ONLY corrected JSON.`;
    text = await runPhase("repair", repairPrompt);
    try {
      parsed = refinedSchema.safeParse(JSON.parse(stripCodeFences(text)));
    } catch {
      throw new StructuredOutputError("Repair response was not valid JSON");
    }
    if (!parsed.success) {
      throw new StructuredOutputError(
        "Structured output failed after repair",
        parsed.error.issues,
      );
    }
  }

  return {
    output: parsed.data,
    usage: {
      tokensIn,
      tokensOut,
      usd: estimateUsd(options.modelSlot, tokensIn, tokensOut),
    },
  };
}