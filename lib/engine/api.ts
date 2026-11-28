import { verifyChain } from "@/lib/domain/hashchain";
import { getGatewaySpendUsd, MODELS } from "@/lib/infra/llm";
import { createDrizzleRunRepository } from "@/lib/infra/db/repositories";
import { hashClientIp, incrementLiveRun, liveRunAllowed } from "@/lib/infra/ratelimit";
import { liveModeOn } from "./spend";

import { compute as computeClocks } from "@/lib/domain/clock";

import { assertScenario } from "./assert-scenario";
import { csafFromSnapshot } from "./csaf-export";
import { createInvestigationRun } from "./create-run";
import { latestReports } from "./reports";
import { executeRunStep } from "./step";
import type { RunSnapshot } from "./types";

const ORG = "nordwerk";

export function getRunRepository() {
  return createDrizzleRunRepository();
}

export async function apiCreateRun(body: {
  scenario: string;
  mode: "live" | "replay";
  clientIp: string;
}) {
  if (body.mode === "live" && !liveModeOn()) {
    return { error: { code: "live_off", message: "LIVE_MODE is off" }, status: 503 as const };
  }
  if (body.mode === "live") {
    const ipHash = hashClientIp(body.clientIp);
    if (!(await liveRunAllowed(ipHash))) {
      return {
        error: { code: "rate_limited", message: "Daily live run limit reached" },
        status: 429 as const,
      };
    }
    await incrementLiveRun(ipHash);
  }

  const repo = getRunRepository();
  const run = await createInvestigationRun(repo, {
    orgId: ORG,
    scenario: body.scenario,
    mode: body.mode,
  });
  return { runId: run.id, status: 201 as const };
}

export async function apiRunStep(runId: string) {
  const repo = getRunRepository();
  const result = await executeRunStep(repo, runId, {
    offlineTools: false,
    models: MODELS,
    gatewaySpendUsd: await getGatewaySpendUsd(),
  });
  if (!result.ok) {
    return { error: { code: result.code, message: result.message }, status: 404 as const };
  }
  const snap = await repo.getSnapshot(runId);
  return {
    events: result.events,
    run: snap?.run,
    busy: "busy" in result ? result.busy : false,
    status: 200 as const,
  };
}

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

export async function apiEvents(runId: string, after = 0) {
  const repo = getRunRepository();
  const snap = await repo.getSnapshot(runId);
  if (!snap) {
    return { error: { code: "not_found", message: "Run not found" }, status: 404 as const };
  }
  const events = snap.events.filter((e) => e.seq > after);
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
    events,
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
    mode: snap.run.mode,
    matrix: matrixCells(snap),
    status: 200 as const,
  };
}

export async function apiExport(runId: string, type: "csaf" | "evidence-pack") {
  const repo = getRunRepository();
  const snap = await repo.getSnapshot(runId);
  if (!snap) {
    return { error: { code: "not_found", message: "Run not found" }, status: 404 as const };
  }
  if (type === "csaf") {
    const doc = csafFromSnapshot(snap);
    return { json: doc, status: 200 as const };
  }
  return {
    json: {
      runId,
      evidence: snap.evidence,
      claims: snap.claims,
      chain: verifyChain(snap.events),
    },
    status: 200 as const,
  };
}

export { assertScenario };