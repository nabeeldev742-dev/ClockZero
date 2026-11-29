/**
 * Inspect a run (no LLM calls): investigator file reads per release, and report audit coverage.
 *   npx tsx scripts/inspect-run.ts [runId]   (default: latest run)
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function main() {
  const { desc } = await import("drizzle-orm");
  const { getDb } = await import("../lib/infra/db/client");
  const { runs } = await import("../lib/infra/db/schema");
  const { createDrizzleRunRepository } =
    await import("../lib/infra/db/repositories");
  const { latestReports } = await import("../lib/engine/reports");

  const id =
    process.argv[2] ??
    (
      await getDb().select().from(runs).orderBy(desc(runs.createdAt)).limit(1)
    )[0]?.id;
  if (!id) return console.log("no runs");
  const snap = await createDrizzleRunRepository().getSnapshot(id);
  if (!snap) return console.log("not found");

  console.log("Investigator tool calls:");
  for (const e of snap.events.filter(
    (x) => x.kind === "tool.called" && x.agent === "investigator",
  )) {
    const a = (e.payload as { args?: Record<string, unknown> }).args ?? {};
    console.log(
      `  [${e.seq}] ${(e.payload as { tool?: string }).tool} ${JSON.stringify(a)}`,
    );
  }

  console.log("\nInvestigator EXPOSURE claims:");
  for (const c of snap.claims.filter((x) => x.agent === "investigator")) {
    console.log(
      `  ${c.id} ${c.releaseId} ${c.vex}/${c.justification ?? "-"} [${c.status}]`,
    );
    console.log(`    ${c.statement}`);
  }

  const audited = new Set(snap.verdicts.map((v) => v.targetId));
  console.log("\nReports (latest per kind):");
  for (const r of latestReports(snap)) {
    const missing = r.sentences.filter((s) => !audited.has(s.id)).length;
    console.log(
      `  ${r.kind} ${r.id.slice(0, 8)}: ${r.sentences.length} sentences, ${missing} unaudited`,
    );
  }
  console.log(
    `all reports rows: ${snap.reports.length}; sentence ids sample: ${snap.reports[0]?.sentences[0]?.id}`,
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
