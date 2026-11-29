import "server-only";

import {
  createLlmClients,
  fetchGatewaySpend,
  PRICE_PER_MTOK,
} from "./llm-core";

export { PRICE_PER_MTOK };

const env = () => ({
  baseURL: process.env.LITELLM_BASE_URL!,
  apiKey: process.env.LITELLM_API_KEY!,
});

export const MODELS = createLlmClients(env());

let gatewaySpendCache: { at: number; usd: number | null } = {
  at: 0,
  usd: null,
};

/** Real gateway spend, cached 60 s (§12.2 budget check). */
export async function getGatewaySpendUsd(): Promise<number | null> {
  const now = Date.now();
  if (now - gatewaySpendCache.at < 60_000) return gatewaySpendCache.usd;
  if (!process.env.LITELLM_BASE_URL || !process.env.LITELLM_API_KEY)
    return null;
  const usd = (await fetchGatewaySpend(env()))?.spendUsd ?? null;
  gatewaySpendCache = { at: now, usd };
  return usd;
}
