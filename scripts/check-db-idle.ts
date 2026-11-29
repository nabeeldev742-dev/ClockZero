/**
 * Diagnose: does a DB query still work after the pool sat idle for 60 s (as during a long LLM call)?
 *   npx tsx scripts/check-db-idle.ts
 */
import { config } from "dotenv";

config({ path: ".env.local" });

function describe(err: unknown): string {
  const parts: string[] = [];
  let e: unknown = err;
  for (let i = 0; e && i < 4; i++) {
    parts.push(e instanceof Error ? `${e.name}: ${e.message.split("\n")[0]}` : String(e));
    e = (e as { cause?: unknown }).cause;
  }
  return parts.join(" <- ");
}

async function main() {
  const { sql } = await import("drizzle-orm");
  const { getDb } = await import("../lib/infra/db/client");
  const db = getDb();
  await db.execute(sql`select 1`);
  console.log("query 1: ok");
  await new Promise((r) => setTimeout(r, 60_000));
  try {
    await db.execute(sql`select 1`);
    console.log("query 2 after 60 s idle: ok");
  } catch (err) {
    console.log(`query 2 after 60 s idle: FAILED — ${describe(err)}`);
  }
  process.exit(0);
}

main();
