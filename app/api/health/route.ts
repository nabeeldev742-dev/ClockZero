import { and, eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getDb } from "@/lib/infra/db/client";
import { usage } from "@/lib/infra/db/schema";
import { hashClientIp } from "@/lib/infra/ratelimit";
import { DAILY_LIVE_RUNS_PER_IP } from "@/lib/shared/live-runs";

export const runtime = "nodejs";

async function checkDb(): Promise<boolean> {
  try {
    const db = getDb();
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const db = await checkDb();
  const liveMode = process.env.LIVE_MODE === "on";

  let liveRunsLeft: number | undefined;
  if (liveMode && db) {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      req.headers.get("x-real-ip") ??
      "127.0.0.1";
    const day = new Date().toISOString().slice(0, 10);
    const ipHash = hashClientIp(ip);
    const rows = await getDb()
      .select({ liveRuns: usage.liveRuns })
      .from(usage)
      .where(and(eq(usage.day, day), eq(usage.ipHash, ipHash)))
      .limit(1);
    const used = rows[0]?.liveRuns ?? 0;
    liveRunsLeft = Math.max(0, DAILY_LIVE_RUNS_PER_IP - used);
  }

  return NextResponse.json({
    ok: db,
    db,
    liveMode,
    liveRunsLeft,
  });
}