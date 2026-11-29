/**
 * Drive one LIVE run from the terminal (real model calls, costs money).
 *   npx tsx scripts/run.ts [--scenario log4shell|no-false-alarm] [--assert]
 * Prints the gateway budget before/after and stops on its own if this run passes MAX_RUN_USD.
 * (--record was dropped: replays are recorded from the DB by scripts/record-replay.ts in Phase 4.)
 */
import { config } from "dotenv";

config({ path: ".env.local" });

import {
  assertScenario,
  createInvestigationRun,
  executeRunStep,
} from "../lib/engine";
import { createRepoInvestigationRun } from "../lib/engine/create-repo-run";
import { createDrizzleRunRepository } from "../lib/infra/db/repositories";
import { createLlmClients, fetchGatewaySpend } from "../lib/infra/llm-core";

const MAX_RUN_USD = 2; // hard stop for one run, measured on the gateway's own meter
const MAX_REQUESTS = 60;

/**
 * Retry transient infrastructure errors (live run 28 Nov: a Neon query failed once mid-run, then worked).
 * The engine's run lock makes a retried step safe: a half-done step is never persisted.
 */
async function withRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const cause =
        err instanceof Error && err.cause instanceof Error
          ? ` (cause: ${err.cause.message})`
          : "";
      const msg = `${err instanceof Error ? err.message.split("\n")[0] : String(err)}${cause}`;
      if (attempt >= 3) throw new Error(`${label} failed 3 times: ${msg}`);
      console.error(
        `  ${label} failed (attempt ${attempt}), retrying: ${msg.slice(0, 200)}`,
      );
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
}

async function main() {
  const repoIdx = process.argv.indexOf("--repo");
  const repoUrl = repoIdx >= 0 ? process.argv[repoIdx + 1] : undefined;
  const cveIdx = process.argv.indexOf("--cve");
  const cveArg = cveIdx >= 0 ? process.argv[cveIdx + 1] : undefined;
  const expectIdx = process.argv.indexOf("--expect");
  const expectArg =
    expectIdx >= 0
      ? (process.argv[expectIdx + 1] as
          "affected" | "not_affected" | "not_present")
      : undefined;

  const scenario =
    process.argv[process.argv.indexOf("--scenario") + 1] === "no-false-alarm"
      ? "no-false-alarm"
      : "log4shell";
  const assert = process.argv.includes("--assert");

  const baseURL = process.env.LITELLM_BASE_URL;
  const apiKey = process.env.LITELLM_API_KEY;
  if (!baseURL || !apiKey)
    throw new Error("Set LITELLM_BASE_URL and LITELLM_API_KEY in .env.local");
  const env = { baseURL, apiKey };
  const models = createLlmClients(env);

  const before = await fetchGatewaySpend(env);
  console.log(
    `Budget before: spent $${before?.spendUsd.toFixed(4) ?? "?"} of $${before?.maxBudgetUsd ?? "?"}`,
  );

  const repo = createDrizzleRunRepository();
  let runId: string;
  if (repoUrl && cveArg) {
    const created = await createRepoInvestigationRun(repo, {
      orgId: "nordwerk",
      repoUrl,
      cve: cveArg,
      mode: "live",
      skipCache: true,
    });
    if ("error" in created) throw new Error(created.error.message);
    runId = created.runId;
    console.log(
      `Run ${runId} (repo: ${repoUrl} ${cveArg})${created.cached ? " [cached]" : ""}\n`,
    );
  } else {
    const run = await createInvestigationRun(repo, {
      orgId: "nordwerk",
      scenario,
      mode: "live",
    });
    runId = run.id;
    console.log(`Run ${runId} (${scenario})\n`);
  }

  const terminal = new Set([
    "awaiting_approval",
    "failed",
    "paused_budget",
    "completed",
  ]);
  const started = Date.now();
  let snap = await repo.getSnapshot(runId);
  for (
    let i = 0;
    snap && !terminal.has(snap.run.status) && i < MAX_REQUESTS;
    i++
  ) {
    const spendNow = (await fetchGatewaySpend(env))?.spendUsd ?? null;
    if (
      before &&
      spendNow !== null &&
      spendNow - before.spendUsd > MAX_RUN_USD
    ) {
      console.error(
        `STOP: this run passed $${MAX_RUN_USD}. Investigate before running again.`,
      );
      break;
    }
    const result = await withRetry("step", () =>
      executeRunStep(repo, runId, { models, gatewaySpendUsd: spendNow }),
    );
    if (!result.ok) {
      console.error(result.message);
      break;
    }
    for (const ev of result.events) {
      const p = ev.payload as Record<string, unknown>;
      const detail = [
        p.tool,
        p.claimId,
        p.releaseId,
        p.vex,
        p.verdict,
        p.decision,
        p.reason,
        p.message,
        p.code,
      ]
        .filter((x) => x !== undefined && x !== null && x !== "")
        .map(String)
        .join(" | ");
      console.log(
        `[${ev.seq}] ${ev.agent.padEnd(12)} ${ev.kind.padEnd(18)} ${detail.slice(0, 160)}`,
      );
    }
    if (result.busy) await new Promise((r) => setTimeout(r, 1500));
    snap = await withRetry("read run", () => repo.getSnapshot(runId));

    // Fail fast: stop when the engine GIVES UP on a step (retries exhausted) or the run failed, so no more money
    // goes into a broken run. A single retried failure is printed above and allowed to recover, as in production.
    if (
      snap?.run.status === "failed" ||
      result.events.some(
        (e) => e.kind === "step.failed" && e.agent === "engine",
      )
    ) {
      console.error("\nSTOP: a step failed. Plan at this point:");
      for (const s of snap?.run.plan ?? []) {
        console.error(
          `  ${s.id} ${s.agent} [${s.releaseIds.join(",")}] ${s.status}`,
        );
      }
      break;
    }
  }

  const after = await fetchGatewaySpend(env);
  const chain = await repo.verifyEventChain(runId);
  console.log(
    `\nstatus: ${snap?.run.status} · ${Math.round((Date.now() - started) / 1000)} s`,
  );
  console.log(
    `decisions: ${snap?.decisions.map((d) => `${d.releaseId}=${d.decision}`).join(", ") ?? "none"}`,
  );
  console.log(
    `hash chain (read back from DB): ${chain.ok ? "ok" : `BROKEN at ${chain.brokenAtSeq}`}`,
  );
  console.log(`estimated cost: $${snap?.run.spendUsd.toFixed(4)}`);
  if (before && after) {
    console.log(
      `REAL cost (gateway): $${(after.spendUsd - before.spendUsd).toFixed(4)} · remaining $${
        after.maxBudgetUsd !== null
          ? (after.maxBudgetUsd - after.spendUsd).toFixed(2)
          : "?"
      }`,
    );
  }

  if (expectArg && snap) {
    const present = snap.claims.some(
      (c) =>
        c.type === "COMPONENT_PRESENT" &&
        c.status === "accepted" &&
        c.cve === snap.run.cve,
    );
    const affected = snap.claims.some(
      (c) =>
        c.type === "EXPOSURE" &&
        c.vex === "affected" &&
        c.status === "accepted",
    );
    // Only a FINISHED run can pass (live run 29 Nov: an Intel failure left no claims and "not_present" passed).
    const finished =
      snap.run.status === "awaiting_approval" ||
      snap.run.status === "completed";
    const ok =
      finished &&
      ((expectArg === "not_present" && !present) ||
        (expectArg === "not_affected" && present && !affected) ||
        (expectArg === "affected" && affected));
    console.log(
      ok
        ? `EXPECT: PASS (${expectArg})`
        : `EXPECT FAIL (${expectArg})${finished ? "" : ` — run not finished (status ${snap.run.status})`}`,
    );
    process.exit(ok ? 0 : 1);
  }

  if (assert && snap && !repoUrl) {
    const check = assertScenario(scenario, snap, {
      requireReplan: scenario === "log4shell",
    });
    console.log(
      check.ok ? "ASSERT: PASS" : `ASSERT FAIL: ${check.errors.join("; ")}`,
    );
    process.exit(check.ok ? 0 : 1);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
