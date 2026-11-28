const GATEWAY_INFO_TTL_MS = 60_000;

let cachedGatewaySpend: { at: number; usd: number | null } = {
  at: 0,
  usd: null,
};

export function spendCapUsd(): number {
  const raw = process.env.SPEND_CAP_USD;
  const n = raw ? Number.parseFloat(raw) : 15;
  return Number.isFinite(n) ? n : 15;
}

export function liveModeOn(): boolean {
  return process.env.LIVE_MODE === "on";
}

export function runSpendCapUsd(): number {
  const raw = process.env.RUN_SPEND_CAP_USD;
  const n = raw ? Number.parseFloat(raw) : 1;
  return Number.isFinite(n) ? n : 1;
}

export function overRunSpendCap(runSpendUsd: number): boolean {
  return runSpendUsd >= runSpendCapUsd();
}

/** Compare cap against gateway spend when live; fall back to estimated sum. */
export async function overSpendCap(
  estimatedSumUsd: number,
  gatewaySpend?: number | null,
): Promise<boolean> {
  if (!liveModeOn()) return false;
  const cap = spendCapUsd();
  const now = Date.now();
  if (now - cachedGatewaySpend.at > GATEWAY_INFO_TTL_MS) {
    cachedGatewaySpend = {
      at: now,
      usd: gatewaySpend ?? null,
    };
  }
  const live = cachedGatewaySpend.usd ?? estimatedSumUsd;
  return live >= cap;
}