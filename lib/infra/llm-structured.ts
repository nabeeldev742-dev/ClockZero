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
  // Without "$schema" the model is less tempted to echo the schema back (live run 29 Nov: Haiku returned the
  // JSON Schema itself instead of data, twice).
  const schema = z.toJSONSchema(unrefined) as Record<string, unknown>;
  delete schema.$schema;
  return JSON.stringify(schema, null, 0);
}

/** True when the model echoed a JSON Schema instead of returning data that conforms to it. */
function looksLikeSchema(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    "$schema" in v || (v.type === "object" && typeof v.properties === "object")
  );
}

function stripCodeFences(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
}

/**
 * Parse the model's JSON, tolerating prose or fences around it (take the outermost {...}).
 * Returns undefined when there is no parseable object.
 */
function parseJsonLoose(text: string): unknown {
  const cleaned = stripCodeFences(text);
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end <= start) return undefined;
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return undefined;
    }
  }
}

/** Short head/tail of a bad response for the error message (no secrets in model output). */
function snippet(text: string): string {
  const t = text.trim();
  return t.length <= 240
    ? t
    : `${t.slice(0, 120)} … ${t.slice(-120)} (${t.length} chars)`;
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
  const baseSystem = `${options.system}\n\nReturn ONLY a JSON object with your answer, no prose, no code fences. The object must conform to this JSON Schema (return the DATA, never the schema itself):\n${schemaHint(unrefinedSchema)}`;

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
  let parsed = refinedSchema.safeParse(parseJsonLoose(text));

  if (!parsed.success) {
    const firstProblem = `${JSON.stringify(parsed.error.issues.slice(0, 5), null, 2)}\nStart of your reply: ${snippet(text)}`;
    const echoedSchema = looksLikeSchema(parseJsonLoose(text));
    const repairPrompt = echoedSchema
      ? `${options.prompt}\n\nYour previous reply was the JSON Schema itself, not an answer. Return ONLY a JSON object containing your actual answer (the data), shaped as the schema describes.`
      : `${options.prompt}\n\nYour previous reply was not valid JSON for the schema:\n${firstProblem}\n\nReturn ONLY the corrected JSON object.`;
    text = await runPhase("repair", repairPrompt);
    const repaired = parseJsonLoose(text);
    if (repaired === undefined) {
      throw new StructuredOutputError(
        `Repair response was not valid JSON: ${snippet(text)}`,
      );
    }
    parsed = refinedSchema.safeParse(repaired);
    if (!parsed.success) {
      throw new StructuredOutputError(
        `Structured output failed after repair: ${parsed.error.issues
          .slice(0, 3)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ")}`,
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
