/**
 * Summarise the most recent run from the DB (no LLM calls): status, plan, failures, spend.
 *   npx tsx scripts/last-run.ts
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const { desc } = await import("drizzle-orm");
  const { getDb } = await import("../lib/infra/db/client");
  const { runs } = await import("../lib/infra/db/schema");
  const { createDrizzleRunRepository } =
    await import("../lib/infra/db/repositories");
  const { fetchGatewaySpend } = await import("../lib/infra/llm-core");

  const [latest] = await getDb()
    .select()
    .from(runs)
    .orderBy(desc(runs.createdAt))
    .limit(1);
  if (!latest) return console.log("no runs");
  const snap = await createDrizzleRunRepository().getSnapshot(latest.id);
  if (!snap) return;

  console.log(
    `run ${latest.id} · ${latest.scenario} · status ${snap.run.status} · steps ${snap.run.stepCount}`,
  );
  console.log("plan:");
  for (const s of snap.run.plan ?? []) {
    console.log(
      `  ${s.id} ${s.agent} [${s.releaseIds.join(",") || "no releases"}] ${s.status} — ${s.task}`,
    );
  }
  const failures = snap.events.filter((e) => e.kind === "step.failed");
  console.log(`step.failed events: ${failures.length}`);
  console.log(`estimated spend (this run): $${snap.run.spendUsd.toFixed(4)}`);
  const g = await fetchGatewaySpend({
    baseURL: process.env.LITELLM_BASE_URL ?? "",
    apiKey: process.env.LITELLM_API_KEY ?? "",
  });
  console.log(
    `gateway total spent: $${g?.spendUsd.toFixed(4) ?? "?"} of $${g?.maxBudgetUsd ?? "?"}`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
