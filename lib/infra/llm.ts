import "server-only";

import { createLlmClients, PRICE_PER_MTOK } from "./llm-core";

export { PRICE_PER_MTOK };

export const MODELS = createLlmClients({
  baseURL: process.env.LITELLM_BASE_URL!,
  apiKey: process.env.LITELLM_API_KEY!,
});

let gatewaySpendCache: { at: number; usd: number | null } = { at: 0, usd: null };

export async function getGatewaySpendUsd(): Promise<number | null> {
  const now = Date.now();
  if (now - gatewaySpendCache.at < 60_000) return gatewaySpendCache.usd;
  const base = process.env.LITELLM_BASE_URL;
  const key = process.env.LITELLM_API_KEY;
  if (!base || !key) return null;
  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/key/info`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { spend?: number; info?: { spend?: number } };
    const spend = body.spend ?? body.info?.spend;
    const usd = typeof spend === "number" ? spend : null;
    gatewaySpendCache = { at: now, usd };
    return usd;
  } catch {
    return null;
  }
}