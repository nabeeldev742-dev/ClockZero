import { getGatewaySpendUsd, MODELS } from "@/lib/infra/llm";
import { createDrizzleRunRepository } from "@/lib/infra/db/repositories";
import { hashClientIp, incrementLiveRun, liveRunAllowed } from "@/lib/infra/ratelimit";
import { liveModeOn } from "./spend";

import { compute as computeClocks } from "@/lib/domain/clock";

import { assertScenario } from "./assert-scenario";
import { csafFromSnapshot } from "./csaf-export";
import { evidencePackFromSnapshot } from "./evidence-pack-export";
import { createInvestigationRun } from "./create-run";
import { createRepoInvestigationRun, mapGithubError } from "./create-repo-run";
import { scanRepo } from "./repo-scan";
import { GithubRepoError } from "@/lib/tools/repo/github";
import { latestReports } from "./reports";
import { executeRunStep } from "./step";
import { getScenario, isDemoScenarioId } from "./scenario";
import type { RunSnapshot } from "./types";

const ORG = "nordwerk";

export function getRunRepository() {
  return createDrizzleRunRepository();
}

export async function apiCreateRun(
  body:
    | { scenario: string; mode: "live" | "replay"; clientIp: string }
    | {
        mode: "live";
        repoUrl: string;
        cve: string;
        ref?: string;
        clientIp: string;
      },
) {
  if (body.mode === "live" && !liveModeOn()) {
    return { error: { code: "live_off", message: "LIVE_MODE is off" }, status: 503 as const };
  }
  const repo = getRunRepository();
  const ipHash =
    body.mode === "live" ? hashClientIp(body.clientIp) : null;

  if ("repoUrl" in body) {
    const result = await createRepoInvestigationRun(repo, {
      orgId: ORG,
      repoUrl: body.repoUrl,
      cve: body.cve,
      mode: "live",
      ref: body.ref,
    });
    if ("error" in result) {
      const status =
        result.error.code === "rate_limited"
          ? 429
          : result.error.code === "private" ||
              result.error.code === "too_large" ||
              result.error.code === "no_manifests" ||
              result.error.code === "invalid_input"
            ? 400
            : 400;
      return { error: result.error, status: status as 400 | 429 };
    }
    if (body.mode === "live" && ipHash && !result.cached) {
      if (!(await liveRunAllowed(ipHash))) {
        return {
          error: {
            code: "rate_limited",
            message: "Daily live run limit reached",
          },
          status: 429 as const,
        };
      }
      await incrementLiveRun(ipHash);
    }
    return {
      runId: result.runId,
      cached: result.cached,
      status: 201 as const,
    };
  }

  if (body.mode === "live" && ipHash) {
    if (!(await liveRunAllowed(ipHash))) {
      return {
        error: { code: "rate_limited", message: "Daily live run limit reached" },
        status: 429 as const,
      };
    }
    await incrementLiveRun(ipHash);
  }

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
  const scenario = getScenario(snap.run);
  return scenario.releaseIds.map((releaseId) => {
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
  const scenario = getScenario(snap.run);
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
    scenario: isDemoScenarioId(snap.run.scenario)
      ? snap.run.scenario
      : scenario.id,
    mode: snap.run.mode,
    repo: scenario.repo ?? null,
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
    json: evidencePackFromSnapshot(snap),
    status: 200 as const,
  };
}

export { assertScenario };
/** Free pre-scan (no AI, no live-run quota): actively exploited CVEs in a public repo. */
export async function apiScanRepo(repoUrl: string) {
  try {
    return { result: await scanRepo(repoUrl), status: 200 as const };
  } catch (err) {
    if (err instanceof GithubRepoError) {
      const e = mapGithubError(err);
      return { error: e, status: (e.code === "rate_limited" ? 429 : 400) as 400 | 429 };
    }
    return {
      error: { code: "scan_failed", message: "Scan failed: a dependency or vulnerability data service did not respond. Please try again." },
      status: 502 as const,
    };
  }
}
