/**
 * DB self-check, no LLM calls: atomic run lock under concurrency + hash chain verified after a DB round-trip.
 * Usage: npx tsx scripts/check-db.ts
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const { createDrizzleRunRepository } =
    await import("../lib/infra/db/repositories");
  const { createInvestigationRun } = await import("../lib/engine/create-run");
  const repo = createDrizzleRunRepository();

  const run = await createInvestigationRun(repo, {
    orgId: "nordwerk",
    scenario: "log4shell",
    mode: "replay",
  });
  const results = await Promise.all(
    [1, 2, 3, 4].map(() => repo.tryAcquireLock(run.id, 60)),
  );
  const winners = results.filter((r) => r !== "busy").length;
  console.log(
    `lock: ${winners} of 4 concurrent requests got the lock (expect 1)`,
  );

  const chain = await repo.verifyEventChain(run.id);
  console.log(
    `hash chain after DB round-trip: ${chain.ok ? "ok" : `BROKEN at ${chain.brokenAtSeq}`}`,
  );

  process.exit(winners === 1 && chain.ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
