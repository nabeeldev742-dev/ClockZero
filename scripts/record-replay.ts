/**
 * Export a finished run to data/replays/<scenario>.json (read-only DB; no LLM).
 *
 *   npx tsx scripts/record-replay.ts <runId>
 *   npx tsx scripts/record-replay.ts <runId> --out data/replays/log4shell.json
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { config } from "dotenv";

import { verifyChain } from "../lib/domain/hashchain";
import { compute as computeClocks } from "../lib/domain/clock";
import { csafFromSnapshot } from "../lib/engine/csaf-export";
import { latestReports } from "../lib/engine/reports";
import type { RunSnapshot } from "../lib/engine/types";
import {
  isReplayScenario,
  type ReplayRecording,
} from "../lib/shared/replay-types";

config({ path: ".env.local" });

const DONE = new Set(["awaiting_approval", "completed"]);

function matrixCells(snap: RunSnapshot) {
  const releases = [
    "nw-gateway@3.1",
    "nw-gateway@3.2",
    "nw-servicetool@1.4",
    "nw-servicetool@1.5",
    "nw-portal@2.0",
    "nw-portal@2.1",
  ];
  return releases.map((releaseId) => {
    const decision = snap.decisions.find((d) => d.releaseId === releaseId);
    const exposure = snap.claims.find(
      (c) =>
        c.releaseId === releaseId &&
        c.type === "EXPOSURE" &&
        c.status === "accepted",
    );
    const productId = releaseId.split("@")[0] ?? releaseId;
    return {
      releaseId,
      productId,
      vex: exposure?.vex ?? null,
      decision: decision?.decision ?? null,
      rationale: decision?.rationale ?? null,
      severeIncidentFlag: decision?.severeIncidentFlag ?? false,
    };
  });
}

function buildSnapshot(snap: RunSnapshot) {
  const clocks =
    snap.run.awarenessAt
      ? {
          awarenessAt: snap.run.awarenessAt,
          fixAvailableAt: snap.run.fixAvailableAt,
          deadlines: computeClocks(
            snap.run.awarenessAt,
            snap.run.fixAvailableAt ?? undefined,
          ),
        }
      : null;
  return {
    run: {
      status: snap.run.status,
      clocks,
      spendUsd: snap.run.spendUsd,
    },
    claims: snap.claims,
    evidence: snap.evidence,
    verdicts: snap.verdicts,
    decisions: snap.decisions,
    reports: latestReports(snap),
    plan: snap.run.plan,
    cve: snap.run.cve,
    scenario: snap.run.scenario,
    mode: "replay",
    matrix: matrixCells(snap),
  };
}

async function main() {
  const runId = process.argv[2];
  const outIdx = process.argv.indexOf("--out");
  if (!runId) {
    console.error("Usage: npx tsx scripts/record-replay.ts <runId> [--out path]");
    process.exit(1);
  }

  const { createDrizzleRunRepository } =
    await import("../lib/infra/db/repositories");
  const repo = createDrizzleRunRepository();
  const snap = await repo.getSnapshot(runId);
  if (!snap) {
    console.error("Run not found");
    process.exit(1);
  }
  // Judges watch this file: only record a finished run whose audit chain verifies (use --out for test exports).
  const chain = verifyChain(snap.events);
  if ((!DONE.has(snap.run.status) || !chain.ok) && outIdx < 0) {
    console.error(
      `Refusing to record: status ${snap.run.status}, chain ${chain.ok ? "ok" : "broken"}. Use --out for a test export.`,
    );
    process.exit(1);
  }
  if (!isReplayScenario(snap.run.scenario)) {
    console.error(`Unknown scenario: ${snap.run.scenario}`);
    process.exit(1);
  }

  const recording: ReplayRecording = {
    version: 1,
    scenario: snap.run.scenario,
    recordedAt: new Date().toISOString(),
    sourceRunId: runId,
    events: snap.events,
    snapshot: buildSnapshot(snap),
    exports: {
      csaf: csafFromSnapshot(snap),
      evidencePack: {
        runId,
        evidence: snap.evidence,
        claims: snap.claims,
        chain: verifyChain(snap.events),
      },
    },
  };

  const outPath =
    outIdx >= 0 && process.argv[outIdx + 1]
      ? process.argv[outIdx + 1]!
      : join("data", "replays", `${snap.run.scenario}.json`);

  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(recording, null, 2), "utf8");
  console.log(
    `Wrote ${outPath} · ${recording.events.length} events · scenario ${recording.scenario}`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});