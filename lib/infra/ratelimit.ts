import "server-only";

import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";

import { getDb } from "@/lib/infra/db/client";
import { usage } from "@/lib/infra/db/schema";
import { dailyLiveRunsPerIpCap } from "@/lib/shared/live-runs";

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function dailySalt(): string {
  return process.env.USAGE_DAILY_SALT ?? "clockzero-demo-salt";
}

export function hashClientIp(ip: string): string {
  return createHash("sha256")
    .update(`${utcDay()}\0${dailySalt()}\0${ip}`)
    .digest("hex");
}

export async function incrementLiveRun(ipHash: string): Promise<void> {
  const day = utcDay();
  const db = getDb();
  await db
    .insert(usage)
    .values({ day, ipHash, liveRuns: 1 })
    .onConflictDoUpdate({
      target: [usage.day, usage.ipHash],
      set: { liveRuns: sql`${usage.liveRuns} + 1` },
    });
}

export async function liveRunAllowed(ipHash: string): Promise<boolean> {
  const day = utcDay();
  const db = getDb();
  const rows = await db
    .select({ liveRuns: usage.liveRuns })
    .from(usage)
    .where(and(eq(usage.day, day), eq(usage.ipHash, ipHash)))
    .limit(1);
  const current = rows[0]?.liveRuns ?? 0;
  return current < dailyLiveRunsPerIpCap();
}