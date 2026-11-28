import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";

export type LlmEnv = {
  baseURL: string;
  apiKey: string;
};

export const MODEL_IDS = {
  reason: "claude-sonnet-5-5",
  fast: "claude-haiku",
} as const;

export type ModelSlot = keyof typeof MODEL_IDS;

/**
 * Estimated USD per million tokens. Deliberately on the high side so the spend cap trips early.
 * The real number is the gateway's own meter (GET {base}/key/info, see scripts/smoke.ts).
 */
export const PRICE_PER_MTOK = {
  reason: { input: 5.0, output: 25.0 },
  fast: { input: 1.0, output: 5.0 },
} as const;

/** Hard output caps per call: never send a request without one (budget rule). */
export const MAX_OUTPUT_TOKENS = { reason: 2000, fast: 1000 } as const;

export function createLlmClients(env: LlmEnv): Record<ModelSlot, LanguageModel> {
  const litellm = createOpenAICompatible({
    name: "litellm",
    baseURL: env.baseURL,
    apiKey: env.apiKey,
    // Sends the JSON schema as response_format; without it the gateway returns free text (smoke test, 28 Nov).
    supportsStructuredOutputs: true,
  });

  return {
    reason: litellm(MODEL_IDS.reason),
    fast: litellm(MODEL_IDS.fast),
  };
}