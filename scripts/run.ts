#!/usr/bin/env npx tsx
import { config } from "dotenv";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

config({ path: ".env.local" });

import { MODELS } from "../lib/infra/llm";
import { createDrizzleRunRepository } from "../lib/infra/db/repositories";
import {
  assertScenario,
  createInvestigationRun,
  executeRunStep,
} from "../lib/engine";
import type { StructuredTransport } from "../lib/infra/llm-structured";

type Args = {
  scenario: "log4shell" | "no-false-alarm";
  assert: boolean;
  record: boolean;
};

function parseArgs(): Args {
  const scenario =
    process.argv.includes("--scenario") &&
    process.argv[process.argv.indexOf("--scenario") + 1] === "no-false-alarm"
      ? "no-false-alarm"
      : "log4shell";
  return {
    scenario,
    assert: process.argv.includes("--assert"),
    record: process.argv.includes("--record"),
  };
}

function recordingTransport(
  agentId: string,
  inner?: StructuredTransport,
): StructuredTransport {
  return async (req) => {
    const res = inner
      ? await inner(req)
      : { text: "{}", inputTokens: 0, outputTokens: 0 };
    if (process.env.CLOCKZERO_RECORD === "1") {
      const dir = join(process.cwd(), "tests", "fixtures", "llm", agentId);
      mkdirSync(dir, { recursive: true });
      const file = join(dir, `live-${req.inputHash}.${req.phase}.json`);
      writeFileSync(file, JSON.stringify(res, null, 2));
    }
    return res;
  };
}

async function main() {
  const args = parseArgs();
  if (args.record) process.env.CLOCKZERO_RECORD = "1";

  const repo = createDrizzleRunRepository();
  const run = await createInvestigationRun(repo, {
    orgId: "nordwerk",
    scenario: args.scenario,
    mode: "live",
  });

  const terminal = new Set([
    "awaiting_approval",
    "failed",
    "paused_budget",
    "completed",
  ]);
  let snap = await repo.getSnapshot(run.id);
  let steps = 0;
  while (snap && !terminal.has(snap.run.status) && steps < 60) {
    const result = await executeRunStep(repo, run.id, {
      offlineTools: false,
      models: MODELS,
      structuredTransport: recordingTransport("live"),
    });
    if (!result.ok) break;
    for (const ev of result.events) {
      const payload = ev.payload as { claimId?: string; decision?: string };
      console.log(
        `[${ev.seq}] ${ev.agent} ${ev.kind}`,
        payload.claimId ?? payload.decision ?? "",
      );
    }
    snap = await repo.getSnapshot(run.id);
    steps += 1;
    if (result.busy === true) {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }

  console.log("status:", snap?.run.status);
  console.log("spendUsd:", snap?.run.spendUsd);
  const chain = await repo.verifyEventChain(run.id);
  console.log("chain:", chain.ok ? "ok" : `broken at ${chain.brokenAtSeq}`);

  if (args.assert && snap) {
    const check = assertScenario(args.scenario, snap, { requireReplan: true });
    if (!check.ok) {
      console.error("ASSERT FAIL:", check.errors.join("; "));
      process.exit(1);
    }
  }

  void MODELS;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});