/** Default per-IP live runs per UTC day (judging-friendly; override on Vercel). */
export const DAILY_LIVE_RUNS_PER_IP_DEFAULT = 25;

/** UI fallback when `/api/health` has not loaded yet (client bundle). */
export const DAILY_LIVE_RUNS_PER_IP = DAILY_LIVE_RUNS_PER_IP_DEFAULT;

/** Server cap from `LIVE_RUNS_PER_IP_PER_DAY` (matches `lib/infra/ratelimit`). */
export function dailyLiveRunsPerIpCap(): number {
  const raw = process.env.LIVE_RUNS_PER_IP_PER_DAY;
  const n = raw ? Number.parseInt(raw, 10) : DAILY_LIVE_RUNS_PER_IP_DEFAULT;
  return Number.isFinite(n) && n > 0 ? n : DAILY_LIVE_RUNS_PER_IP_DEFAULT;
}