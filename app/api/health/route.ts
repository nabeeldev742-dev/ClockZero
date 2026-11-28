import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getDb } from "@/lib/infra/db/client";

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

export async function GET() {
  const db = await checkDb();
  const liveMode = process.env.LIVE_MODE === "on";

  return NextResponse.json({
    ok: db,
    db,
    liveMode,
  });
}