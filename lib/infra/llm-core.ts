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
// Ceilings, not targets (you pay only for tokens produced). 1000 truncated Intel's JSON for 6 releases in
// the first live run (28 Nov), which failed the run; 4000 fits the largest outputs (Intel, 3 reports).
export const MAX_OUTPUT_TOKENS = { reason: 4000, fast: 4000 } as const;

/**
 * The gateway's real spend meter for this key (LiteLLM `/key/info`, served next to `/v1`, not under it:
 * verified by scripts/smoke.ts). Returns null when unavailable. Never logs the key.
 */
export async function fetchGatewaySpend(
  env: LlmEnv,
): Promise<{ spendUsd: number; maxBudgetUsd: number | null } | null> {
  const root = env.baseURL.replace(/\/$/, "").replace(/\/v1$/, "");
  try {
    const res = await fetch(`${root}/key/info`, {
      headers: { Authorization: `Bearer ${env.apiKey}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      info?: { spend?: number; max_budget?: number | null };
    };
    const spend = body.info?.spend;
    return typeof spend === "number"
      ? { spendUsd: spend, maxBudgetUsd: body.info?.max_budget ?? null }
      : null;
  } catch {
    return null;
  }
}

export function createLlmClients(
  env: LlmEnv,
): Record<ModelSlot, LanguageModel> {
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
