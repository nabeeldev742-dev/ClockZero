import { randomUUID } from "node:crypto";

import { AGENTS } from "@/lib/agents";
import type { CoordinatorOutput, IntelOutput } from "@/lib/agents/schemas";
import type { ToolLoopTransport } from "@/lib/agents/tool-loop";
import type { AgentId } from "@/lib/agents/types";
import { compute as computeClock } from "@/lib/domain/clock";
import {
  escalate,
  evaluate,
  releaseDecisionInput,
} from "@/lib/domain/decision";
import { guardClaims, type GuardContext } from "@/lib/domain/guards";
import type { LanguageModel } from "ai";

import type { StructuredTransport } from "@/lib/infra/llm-structured";
import type { ModelSlot } from "@/lib/infra/llm-core";
import { buildToolRegistry } from "@/lib/tools/registry";
import type { EvidenceSink } from "@/lib/tools/types";
import { createToolDeps, type InjectedIncident } from "@/lib/tools/deps";
import {
  formatClaimId,
  formatEvidenceId,
  parseClaimId,
  parseEvidenceId,
} from "@/lib/shared/ids";
import type { EvidenceKind, PlanStep } from "@/lib/shared/schemas";

import {
  assertReportSentenceGuards,
  buildAuditorForClaims,
  claimAuditText,
  buildAuditorForReports,
} from "./auditor-build";
import { RUN_LOCK_SECONDS } from "./lock";
import { latestReports } from "./reports";
import type { RunRepository } from "./persist";
import { createRunEvidenceSink } from "./run-evidence-sink";
import {
  buildInc0007,
  fleetLines,
  getScenario,
  matchesVulnerablePackage,
  portfolioSummary,
  productIdForRelease,
  releaseDate,
  sbomPurls,
  type ScenarioConfig,
} from "./scenario";
import {
  liveModeOn,
  overRunSpendCap,
  overSpendCap,
  runSpendCapUsd,
} from "./spend";
import { releaseHasE1 } from "./vex-engine";
import type {
  ClaimRow,
  EvidenceRow,
  PersistStepPayload,
  RunSnapshot,
  StoredPlanStep,
  StepResult,
} from "./types";
import {
  buildEngineVexClaims,
  releasesNeedingInvestigator,
} from "./vex-engine";

/** Thrown when a plan step has nothing left to do; the step is marked done with no model call. */
class SkipStep extends Error {}

type ClaimLike = { type: string; releaseId?: string | null; status?: string };

/**
 * Findings Intel's own tools returned this step that its answer does not claim (and no live claim covers):
 * an OSV match for a release's vulnerable component → COMPONENT_PRESENT; KEV listed → KNOWN_EXPLOITED;
 * an injected incident → PRODUCT_EXPLOITATION. Pure function over this step's evidence.
 */
export function intelGaps(input: {
  releaseIds: string[];
  vulnerablePackage: string;
  vulnerablePackages?: string[];
  resolveSbomPurls?: (releaseId: string) => string[];
  stepEvidence: { kind: string; excerpt: string }[];
  incidents: { releaseId: string }[];
  existing: ClaimLike[];
  proposed: ClaimLike[];
}): string[] {
  const prefixes =
    input.vulnerablePackages && input.vulnerablePackages.length > 0
      ? input.vulnerablePackages
      : [input.vulnerablePackage];
  const purlsFor =
    input.resolveSbomPurls ??
    ((releaseId: string) =>
      sbomPurls({ kind: "demo", components: {} } as ScenarioConfig, releaseId));
  const live = [
    ...input.existing.filter(
      (c) => c.status !== "rejected" && c.status !== "superseded",
    ),
    ...input.proposed,
  ];
  const has = (type: string, releaseId?: string) =>
    live.some(
      (c) =>
        c.type === type &&
        (releaseId === undefined || c.releaseId === releaseId),
    );
  const gaps: string[] = [];

  const matchedPurls = new Set<string>();
  for (const ev of input.stepEvidence.filter((e) => e.kind === "OSV")) {
    try {
      const rows = JSON.parse(ev.excerpt) as {
        purl?: string;
        matchesAlertCve?: boolean;
      }[];
      if (Array.isArray(rows))
        for (const r of rows)
          if (r.matchesAlertCve && r.purl) matchedPurls.add(r.purl);
    } catch {
      /* osv.vuln excerpts are objects, not rows */
    }
  }
  for (const releaseId of input.releaseIds) {
    const hit = purlsFor(releaseId).some(
      (p) =>
        matchedPurls.has(p) &&
        prefixes.some((prefix) => p.startsWith(`${prefix}@`)),
    );
    if (hit && !has("COMPONENT_PRESENT", releaseId))
      gaps.push(`COMPONENT_PRESENT for ${releaseId}`);
  }

  const kevListed = input.stepEvidence.some((e) => {
    if (e.kind !== "KEV") return false;
    try {
      return (JSON.parse(e.excerpt) as { listed?: boolean }).listed === true;
    } catch {
      return false;
    }
  });
  if (kevListed && !has("KNOWN_EXPLOITED"))
    gaps.push("CVE-level KNOWN_EXPLOITED (KEV lists the CVE)");

  for (const inc of input.incidents) {
    if (
      input.releaseIds.includes(inc.releaseId) &&
      !has("PRODUCT_EXPLOITATION", inc.releaseId)
    ) {
      gaps.push(`PRODUCT_EXPLOITATION for ${inc.releaseId} (incident present)`);
    }
  }
  return gaps;
}

const MAX_STEPS = 40;
const MAX_STEP_FAILURES = 2;
const MAX_REPLANS = 3;

export function applyRepoEarlyExitPlan(
  plan: StoredPlanStep[] | null,
): StoredPlanStep[] | null {
  return (
    plan?.map((s) =>
      s.agent === "investigator" ||
      s.agent === "verifier" ||
      s.agent === "reporting"
        ? { ...s, status: "skipped" as const }
        : s,
    ) ?? plan
  );
}

export type EngineStepOptions = {
  structuredTransport?: StructuredTransport;
  toolLoopTransport?: ToolLoopTransport;
  offlineTools?: boolean;
  incidentsByRun?: Map<string, InjectedIncident[]>;
  models?: Record<ModelSlot, LanguageModel>;
  /** Live budget check: gateway spend from /key/info (API supplies). */
  gatewaySpendUsd?: number | null;
};

function normalizePlan(steps: PlanStep[]): StoredPlanStep[] {
  return steps.map((s, i) => ({
    ...s,
    id: `ps-${i + 1}`,
    status: "pending" as const,
  }));
}

function nextPending(plan: StoredPlanStep[] | null): StoredPlanStep | null {
  if (!plan) return null;
  return plan.find((s) => s.status === "pending") ?? null;
}

function markStepDone(
  plan: StoredPlanStep[] | null,
  stepId: string,
): StoredPlanStep[] | null {
  if (!plan) return plan;
  return plan.map((s) =>
    s.id === stepId ? { ...s, status: "done" as const } : s,
  );
}

function createIdCounters(snapshot: RunSnapshot) {
  let evMax = Math.max(
    0,
    ...snapshot.evidence.map((e) => parseEvidenceId(e.id) ?? 0),
  );
  let clMax = Math.max(
    0,
    ...snapshot.claims.map((c) => parseClaimId(c.id) ?? 0),
  );
  return {
    nextEvidence: () => formatEvidenceId(++evMax),
    nextClaim: () => formatClaimId(++clMax),
  };
}

function guardIndex(evidence: EvidenceRow[]): GuardContext["evidenceIndex"] {
  const map = new Map();
  for (const e of evidence) {
    const sub = e.subject as { releaseId?: string };
    map.set(e.id, {
      id: e.id,
      kind: e.kind as EvidenceKind,
      simulated: e.simulated,
      releaseId: sub.releaseId,
    });
  }
  return map;
}

/**
 * What the Coordinator needs to re-plan only the remaining work (not the whole pipeline again):
 * every claim with status, current decisions, completed plan steps, and which releases still need work.
 */
function runStateSummary(
  snapshot: RunSnapshot,
  scenario: ScenarioConfig,
): string {
  if (snapshot.claims.length === 0) return "Fresh run: nothing done yet.";
  const claimLines = snapshot.claims.map(
    (c) =>
      `${c.id} ${c.type} ${c.releaseId ?? "(CVE-level)"} ${c.vex ?? ""} [${c.status}] by ${c.agent}`,
  );
  const done = (snapshot.run.plan ?? [])
    .filter((s) => s.status === "done")
    .map((s) => `${s.agent}(${s.releaseIds.join(",")})`);
  const needInvestigation = releasesNeedingInvestigator(
    scenario.releaseIds,
    snapshot.claims,
    scenario.cve,
  );
  return [
    `Completed steps: ${done.join(" → ") || "none"}`,
    `Claims:\n${claimLines.join("\n")}`,
    `Decisions: ${snapshot.decisions.map((d) => `${d.releaseId}=${d.decision}`).join(", ") || "none"}`,
    `Releases with E1+E2 still needing the Investigator: ${needInvestigation.join(", ") || "none"}`,
    "Plan ONLY the remaining work. Do not repeat completed steps unless a trigger requires it.",
  ].join("\n");
}

export async function executeRunStep(
  repo: RunRepository,
  runId: string,
  options: EngineStepOptions = {},
): Promise<StepResult> {
  const snap = await repo.getSnapshot(runId);
  if (!snap) return { ok: false, code: "not_found", message: "Run not found" };

  const locked = await repo.tryAcquireLock(runId, RUN_LOCK_SECONDS);
  if (locked === "busy") {
    return { ok: true, busy: true, events: [], run: snap.run };
  }

  const scenario = getScenario(snap.run);
  if (
    snap.run.mode === "live" &&
    liveModeOn() &&
    overRunSpendCap(snap.run.spendUsd)
  ) {
    const paused = await repo.persistStep({
      runId,
      runPatch: { status: "paused_budget", triggers: [] },
      newEvidence: [],
      newClaims: [],
      claimPatches: [],
      newVerdicts: [],
      newDecisions: [],
      newReports: [],
      newEvents: [
        {
          seq: snap.events.length + 1,
          at: new Date().toISOString(),
          agent: "engine",
          kind: "run.paused_budget",
          payload: { reason: "per-run cap", capUsd: runSpendCapUsd() },
        },
      ],
    });
    return {
      ok: true,
      busy: false,
      events: paused.events.slice(snap.events.length),
      run: paused.run,
    };
  }
  if (
    snap.run.mode === "live" &&
    liveModeOn() &&
    (await overSpendCap(
      await repo.sumEstimatedSpendUsd(),
      options.gatewaySpendUsd,
    ))
  ) {
    const paused = await repo.persistStep({
      runId,
      runPatch: { status: "paused_budget", triggers: [] },
      newEvidence: [],
      newClaims: [],
      claimPatches: [],
      newVerdicts: [],
      newDecisions: [],
      newReports: [],
      newEvents: [
        {
          seq: snap.events.length + 1,
          at: new Date().toISOString(),
          agent: "engine",
          kind: "run.paused_budget",
          payload: {},
        },
      ],
    });
    return {
      ok: true,
      busy: false,
      events: paused.events.slice(snap.events.length),
      run: paused.run,
    };
  }

  if (snap.run.stepCount >= MAX_STEPS) {
    return {
      ok: true,
      busy: false,
      events: [],
      run: { ...snap.run, status: "failed" },
    };
  }

  const ids = createIdCounters(snap);
  const newEvidence: EvidenceRow[] = [];
  const newClaims: ClaimRow[] = [];
  const claimPatches: PersistStepPayload["claimPatches"] = [];
  const newVerdicts: PersistStepPayload["newVerdicts"] = [];
  const newDecisions: PersistStepPayload["newDecisions"] = [];
  const newReports: PersistStepPayload["newReports"] = [];
  const eventDrafts: PersistStepPayload["newEvents"] = [];
  const triggers = [...snap.run.triggers];
  let plan = snap.run.plan;
  let status = snap.run.status;
  let awarenessAt = snap.run.awarenessAt;
  let fixAvailableAt = snap.run.fixAvailableAt;
  let spendUsd = snap.run.spendUsd;
  const replanCounts = { ...snap.run.replanCounts };
  const investigatorDone = { ...snap.run.investigatorDone };

  // Injected incidents are rebuilt from the run's own events, so they survive across serverless requests
  // (each POST /step may run in a fresh process; an in-memory map alone would lose INC-0007).
  const incidents =
    options.incidentsByRun ?? new Map<string, InjectedIncident[]>();
  if (!incidents.has(runId)) incidents.set(runId, []);
  for (const e of snap.events) {
    const p = e.payload as {
      incidentId?: string;
      releaseId?: string;
      reportedAt?: string;
    };
    if (
      e.kind === "evidence.injected" &&
      p.incidentId === "INC-0007" &&
      p.releaseId &&
      !incidents.get(runId)!.some((i) => i.id === p.incidentId)
    ) {
      incidents
        .get(runId)!
        .push(buildInc0007(p.releaseId, p.reportedAt ?? e.at));
    }
  }

  const sink = createRunEvidenceSink(() => ids.nextEvidence(), newEvidence);

  const emit = (
    kind: string,
    agent: string,
    payload: Record<string, unknown>,
  ) => {
    eventDrafts.push({
      seq: snap.events.length + eventDrafts.length + 1,
      at: new Date().toISOString(),
      agent: agent as PersistStepPayload["newEvents"][0]["agent"],
      kind: kind as PersistStepPayload["newEvents"][0]["kind"],
      payload,
    });
  };

  const toolRegistry = buildToolRegistry(
    createToolDeps({
      sink,
      offline: options.offlineTools ?? false,
      runId,
      orgId: snap.run.orgId,
      incidentsByRun: incidents,
      scenario,
    }),
  );

  let actionAgent: AgentId | "engine" = "coordinator";
  let planStep: StoredPlanStep | null = null;
  if (!plan || triggers.length > 0) {
    actionAgent = "coordinator";
  } else {
    planStep = nextPending(plan);
    // Safety net (live run 28 Nov: the Coordinator's plan ended after the exposure audit). A run must not
    // reach awaiting_approval without drafts: append reporting + its audit, logged as an engine action.
    const hasReports = snap.reports.length > 0;
    const audited = new Set(snap.verdicts.map((v) => v.targetId));
    const latestUnaudited = latestReports(snap).some((r) =>
      r.sentences.some((s) => !audited.has(s.id)),
    );
    const reportingDone = plan.some(
      (s) => s.agent === "reporting" && s.status === "done",
    );
    // Live run 28 Nov: one plan ended without reporting, another re-drafted without a final audit.
    const tail: Pick<StoredPlanStep, "agent" | "task" | "reason">[] =
      planStep || triggers.length > 0
        ? []
        : !hasReports && !reportingDone
          ? [
              {
                agent: "reporting",
                task: "Draft the reports",
                reason: "Plan ended without reporting (added by engine)",
              },
              {
                agent: "auditor",
                task: "Audit report sentences",
                reason: "Every draft is audited (added by engine)",
              },
            ]
          : latestUnaudited
            ? [
                {
                  agent: "auditor",
                  task: "Audit report sentences",
                  reason: "Latest drafts not audited yet (added by engine)",
                },
              ]
            : [];
    if (tail.length > 0) {
      const n = plan.length;
      plan = [
        ...plan,
        ...tail.map((t, i) => ({
          ...t,
          id: `ps-${n + i + 1}`,
          releaseIds: [],
          status: "pending" as const,
        })),
      ];
      emit("plan.created", "engine", {
        steps: tail.length,
        rationale: `Engine appended: ${tail.map((t) => t.agent).join(" → ")} (${tail[0]!.reason}).`,
      });
      planStep = nextPending(plan);
    }
    if (!planStep) {
      status = status === "drafting" ? "awaiting_approval" : status;
      if (status !== "awaiting_approval") status = "awaiting_approval";
    } else {
      actionAgent = planStep.agent;
    }
  }

  if (
    planStep === null &&
    triggers.length === 0 &&
    plan &&
    !nextPending(plan)
  ) {
    const persisted = await repo.persistStep({
      runId,
      runPatch: { status: "awaiting_approval", plan, triggers, spendUsd },
      newEvidence,
      newClaims,
      claimPatches,
      newVerdicts,
      newDecisions,
      newReports,
      newEvents: eventDrafts,
    });
    return {
      ok: true,
      busy: false,
      events: persisted.events.slice(snap.events.length),
      run: persisted.run,
    };
  }

  const agentCtxBase = {
    runId,
    tools: toolRegistry,
    emit: (e: {
      kind: string;
      agent: AgentId;
      payload: Record<string, unknown>;
    }) => emit(e.kind, e.agent, e.payload),
    budget: { maxCalls: 40, maxTokens: 500_000 },
    structuredTransport: options.structuredTransport,
    toolLoopTransport: options.toolLoopTransport,
    models: options.models,
  };

  const allEvidence = () => [...snap.evidence, ...newEvidence];
  const allClaims = () => [...snap.claims, ...newClaims];
  let keepStepPending = false;
  let stepFailed = false;

  try {
    if (actionAgent === "coordinator") {
      const agent = AGENTS.coordinator;
      const result = await agent.run({
        ...agentCtxBase,
        input: {
          cve: scenario.cve,
          alertSummary: scenario.alertSummary,
          portfolioSummary: portfolioSummary(scenario),
          runStateSummary: runStateSummary(snap, scenario),
          triggers,
        },
      });
      spendUsd += result.usage.usd;
      const out = result.output as CoordinatorOutput;
      plan = normalizePlan(out.steps);
      // Guarantee: an injected incident with no live PRODUCT_EXPLOITATION claim gets an Intel + audit step
      // first (live run 28 Nov: two triggers arrived together and the plan only addressed the other one).
      const unclaimed = (incidents.get(runId) ?? [])
        .map((i) => i.releaseId)
        .filter(
          (r) =>
            !allClaims().some(
              (c) =>
                c.type === "PRODUCT_EXPLOITATION" &&
                c.releaseId === r &&
                c.status !== "rejected" &&
                c.status !== "superseded",
            ) &&
            !plan!.some((s) => s.agent === "intel" && s.releaseIds.includes(r)),
        );
      if (unclaimed.length > 0) {
        plan = [
          {
            id: "ps-e1",
            agent: "intel",
            releaseIds: unclaimed,
            task: "Assess the new incident evidence",
            reason: "Incident not yet claimed (added by engine)",
            status: "pending",
          },
          {
            id: "ps-e2",
            agent: "auditor",
            releaseIds: unclaimed,
            task: "Audit the incident claim",
            reason: "Every claim is audited (added by engine)",
            status: "pending",
          },
          ...plan,
        ];
      }
      triggers.length = 0;
      status = "investigating";
      emit("plan.created", "coordinator", {
        steps: plan.length,
        rationale: out.rationale,
      });
      if (unclaimed.length > 0) {
        emit("plan.created", "engine", {
          steps: 2,
          rationale: `Engine added: intel → auditor for the unclaimed incident on ${unclaimed.join(", ")}.`,
        });
      }
    } else if (actionAgent === "intel") {
      const agent = AGENTS.intel;
      const result = await agent.run({
        ...agentCtxBase,
        // Only the releases this plan step names (a re-plan may target one release, e.g. after INC-0007).
        input: {
          cve: scenario.cve,
          releaseIds: planStep?.releaseIds.length
            ? planStep.releaseIds
            : scenario.releaseIds,
        },
      });
      spendUsd += result.usage.usd;
      const out = result.output as IntelOutput;
      // Consistency check against Intel's OWN tool results: a finding the tools returned must become a claim.
      // Live runs 28 Nov: Intel once returned no claims at all (silent "nothing found" for Scenario B), and an
      // incident was never claimed. A gap fails the step, which is retried (max 2), never passed silently.
      const gaps = intelGaps({
        releaseIds: planStep?.releaseIds.length
          ? planStep.releaseIds
          : scenario.releaseIds,
        vulnerablePackage: scenario.vulnerablePackage,
        vulnerablePackages: scenario.vulnerablePackages,
        resolveSbomPurls: (id) => sbomPurls(scenario, id),
        stepEvidence: newEvidence,
        incidents: incidents.get(runId) ?? [],
        existing: allClaims(),
        proposed: out.claims,
      });
      if (gaps.length > 0) {
        throw new Error(
          `Intel answer is missing findings its tools returned: ${gaps.join("; ")}`,
        );
      }
      for (const draft of out.claims) {
        const id = ids.nextClaim();
        const row: ClaimRow = {
          ...draft,
          id,
          agent: "intel",
          status: "proposed",
        };
        newClaims.push(row);
        emit("claim.proposed", "intel", { claimId: id, type: draft.type });
      }
    } else if (actionAgent === "investigator" && planStep) {
      // One release per request (§12.2 "one agent action"); the plan step stays pending until every release
      // it names has a live (non-rejected) investigator claim. A rejected claim gets re-investigated.
      const hasLiveClaim = (r: string) =>
        allClaims().some(
          (c) =>
            c.agent === "investigator" &&
            c.type === "EXPOSURE" &&
            c.releaseId === r &&
            c.status !== "rejected" &&
            c.status !== "superseded",
        );
      // §7.3: only releases with E1 AND E2 and no live investigator verdict are investigated, whatever the
      // Coordinator planned (live run 28 Nov: it planned Investigator calls in Scenario B, with no E2).
      const need = new Set(
        releasesNeedingInvestigator(
          scenario.releaseIds,
          allClaims(),
          scenario.cve,
        ),
      );
      // An empty releaseIds list means "all" (live run 28 Nov: the Coordinator left every list empty).
      const targets = planStep.releaseIds.length
        ? planStep.releaseIds
        : scenario.releaseIds;
      const todo = targets.filter((r) => need.has(r) && !hasLiveClaim(r));
      keepStepPending = todo.length > 1;
      const releaseId = todo[0];
      if (!releaseId)
        throw new SkipStep("All releases in this step are already settled");
      const claimsBlock = buildInvestigatorContext(
        snap,
        releaseId,
        allClaims(),
      );
      const agent = AGENTS.investigator;
      const result = await agent.run({
        ...agentCtxBase,
        input: {
          cve: scenario.cve,
          releaseId,
          claimsAndEvidence: claimsBlock,
          supplierAdvisory: scenario.supplierAdvisory,
          // E1 proof for this release (accepted COMPONENT_PRESENT evidence: SBOM + OSV). Live run 29 Nov on a real
          // repo: log4j-core came transitively, so the Investigator's code quotes could not show the version and
          // the Auditor (rightly) rejected "affected" four times until escalation.
          // Label each id with the ACCEPTED claim that cites it (the audited finding), not a truncated raw
          // excerpt: live run 29 Nov, a 160-char OSV excerpt showed an unrelated library and misled the agent.
          citableEvidence: (() => {
            const evById = new Map(allEvidence().map((e) => [e.id, e]));
            const out = new Map<string, string>();
            for (const c of allClaims()) {
              if (
                c.type !== "COMPONENT_PRESENT" ||
                c.releaseId !== releaseId ||
                c.status !== "accepted"
              )
                continue;
              for (const id of c.evidenceIds) {
                const e = evById.get(id);
                if (e && !out.has(id))
                  out.set(
                    id,
                    `${e.kind} supporting ${c.id}: ${c.statement.slice(0, 300)}`,
                  );
              }
            }
            return [...out].map(([id, label]) => ({ id, label }));
          })(),
        },
      });
      spendUsd += result.usage.usd;
      const id = ids.nextClaim();
      newClaims.push({
        ...result.output.claim,
        id,
        agent: "investigator",
        status: "proposed",
      });
      emit("claim.proposed", "investigator", { claimId: id, releaseId });
      investigatorDone[releaseId] = true;

      if (
        scenario.injectInc0007 &&
        snap.run.mode === "live" &&
        releaseId === "nw-gateway@3.1" &&
        !incidents.get(runId)!.some((i) => i.id === "INC-0007")
      ) {
        const inc = buildInc0007(releaseId, new Date().toISOString());
        incidents.get(runId)!.push(inc);
        emit("evidence.injected", "engine", {
          incidentId: inc.id,
          releaseId,
          reportedAt: inc.reportedAt,
          simulated: true,
        });
        triggers.push(
          `INC-0007 injected on ${releaseId} — reassess exploitation`,
        );
      }
    } else if (actionAgent === "verifier" && planStep) {
      // Only releases with an accepted `affected` EXPOSURE claim and no live REMEDIATION claim yet.
      const affected = (r: string) =>
        allClaims().some(
          (c) =>
            c.type === "EXPOSURE" &&
            c.vex === "affected" &&
            c.status === "accepted" &&
            c.releaseId === r,
        );
      const verified = (r: string) =>
        allClaims().some(
          (c) =>
            c.type === "REMEDIATION" &&
            c.releaseId === r &&
            c.status !== "rejected" &&
            c.status !== "superseded",
        );
      const targets = (
        planStep.releaseIds.length ? planStep.releaseIds : scenario.releaseIds
      ).filter((r) => affected(r) && !verified(r));
      keepStepPending = targets.length > 1;
      const releaseId = targets[0];
      if (!releaseId) throw new SkipStep("No affected release left to verify");
      const component = allClaims().find(
        (c) =>
          c.status === "accepted" &&
          c.type === "COMPONENT_PRESENT" &&
          c.releaseId === releaseId,
      );
      // The affected component comes from the release's SBOM, not a hard-coded purl.
      const componentPurl =
        sbomPurls(scenario, releaseId).find((p) =>
          matchesVulnerablePackage(scenario, p),
        ) ?? scenario.vulnerablePackage;
      const agent = AGENTS.verifier;
      const result = await agent.run({
        ...agentCtxBase,
        input: {
          cve: scenario.cve,
          releaseId,
          componentPurl,
          // Live run 28 Nov: without this the Verifier proposed log4j 2.15.0 (first fix for this CVE, known to be
          // incomplete) although the product's own later release already ships 2.17.1.
          contextNotes: [
            component?.statement ?? "",
            ...scenario.releaseIds
              .filter(
                (r) =>
                  r !== releaseId &&
                  productIdForRelease(r) === productIdForRelease(releaseId),
              )
              .map((r) => {
                const purl = sbomPurls(scenario, r).find((p) =>
                  matchesVulnerablePackage(scenario, p),
                );
                return `Other release of the same product ${r} ships: ${purl ?? "the vulnerable package is not present"}`;
              }),
          ].join("\n"),
        },
      });
      spendUsd += result.usage.usd;
      const id = ids.nextClaim();
      newClaims.push({
        ...result.output.claim,
        id,
        agent: "verifier",
        status: "proposed",
      });
      emit("claim.proposed", "verifier", { claimId: id, releaseId });
      if (
        result.output.verification.V1_advisory_rescan === "pass" &&
        !fixAvailableAt
      ) {
        // Suggestion only (§7.4): the release date of a later release of the same product that ships the fix.
        // A human confirms it via POST /confirm before the final-report deadline counts.
        const fixedRelease = allClaims().find(
          (c) =>
            c.type === "EXPOSURE" &&
            c.vex === "fixed" &&
            c.status === "accepted" &&
            c.releaseId &&
            productIdForRelease(c.releaseId) === productIdForRelease(releaseId),
        );
        fixAvailableAt = fixedRelease?.releaseId
          ? releaseDate(scenario, fixedRelease.releaseId)
          : null;
      }
    } else if (actionAgent === "reporting") {
      const reportable = [...snap.decisions, ...newDecisions]
        .filter((d) => d.decision === "REPORTABLE_CANDIDATE")
        .map((d) => d.releaseId);
      const hasReportable = reportable.length > 0;
      const agent = AGENTS.reporting;
      const clocks = awarenessAt
        ? computeClock(awarenessAt, fixAvailableAt ?? undefined)
        : null;
      const result = await agent.run({
        ...agentCtxBase,
        input: {
          cve: scenario.cve,
          hasReportableRelease: hasReportable,
          // Same facts the Auditor sees (type, release, VEX): with only id + statement the Reporting Officer
          // wrote "the claim does not name its release" sentences that the Auditor rejected (live run 28 Nov).
          acceptedClaimsBlock: allClaims()
            .filter((c) => c.status === "accepted")
            .map((c) => `[${c.id}] ${claimAuditText(c)}`)
            .join("\n"),
          decisionsBlock: [...snap.decisions, ...newDecisions]
            .map((d) => `${d.releaseId}=${d.decision}`)
            .join("\n"),
          clocksBlock: clocks ? JSON.stringify(clocks) : "n/a",
          fleetBlock:
            fleetLines(scenario, reportable) || "No reportable releases.",
        },
      });
      spendUsd += result.usage.usd;
      for (const report of result.output.reports) {
        const reportId = randomUUID();
        // Sentence ids must be unique per draft: the model numbers every draft "s1, s2, …", so a re-draft's
        // sentences looked already audited by the old draft's verdicts (live run 28 Nov).
        const sentences = report.sentences.map((s) => ({
          ...s,
          id: `${reportId.slice(0, 8)}-${s.id}`,
        }));
        const guardIssues = assertReportSentenceGuards(
          [
            {
              id: reportId,
              kind: report.kind,
              sentences,
              bodyMd: "",
              status: "draft",
            },
          ],
          allClaims(),
        );
        if (guardIssues.length) {
          for (const msg of guardIssues) {
            emit("guard.rejected", "engine", { message: msg });
            triggers.push(msg);
          }
        } else {
          newReports.push({
            id: reportId,
            kind: report.kind,
            sentences,
            bodyMd: sentences.map((s) => s.text).join("\n"),
            status: "draft",
          });
          emit("report.drafted", "reporting", { reportId, kind: report.kind });
        }
      }
      status = "drafting";
    } else if (actionAgent === "auditor" && planStep) {
      // What to audit comes from the run state, not from the wording of the Coordinator's task:
      // proposed claims first; otherwise draft report sentences that have no verdict yet; otherwise nothing.
      const proposed = allClaims().filter((c) => c.status === "proposed");
      const audited = new Set(snap.verdicts.map((v) => v.targetId));
      // Only the current draft per kind; superseded drafts are history, not audit work.
      const unauditedReports = latestReports(snap, newReports).filter(
        (r) =>
          r.status === "draft" && r.sentences.some((s) => !audited.has(s.id)),
      );
      const scope =
        proposed.length > 0
          ? "claims"
          : unauditedReports.length > 0
            ? "report"
            : "none";
      if (scope === "none") throw new SkipStep("Nothing waiting for audit");
      if (scope === "report") {
        const decided = [...snap.decisions, ...newDecisions];
        const reportableIds = decided
          .filter((d) => d.decision === "REPORTABLE_CANDIDATE")
          .map((d) => d.releaseId);
        const engineFacts = [
          `Decisions: ${decided.map((d) => `${d.releaseId}=${d.decision}${d.severeIncidentFlag ? " (severe incident)" : ""}`).join(", ")}`,
          `CRA clock: ${awarenessAt ? JSON.stringify(computeClock(awarenessAt, fixAvailableAt ?? undefined)) : "not started"} (awareness at ${awarenessAt ?? "n/a"})`,
          `Fleet (SIMULATED):\n${fleetLines(scenario, reportableIds) || "no reportable releases"}`,
        ].join("\n");
        const input = buildAuditorForReports(
          unauditedReports,
          allClaims(),
          allEvidence(),
          engineFacts,
        );
        const agent = AGENTS.auditor;
        const result = await agent.run({ ...agentCtxBase, input });
        spendUsd += result.usage.usd;
        // Accept "s1" for "<draft>-s1": map a verdict to the current draft's sentence if the prefix was dropped.
        const sentenceIds = unauditedReports.flatMap((r) =>
          r.sentences.map((s) => s.id),
        );
        const verdicts = result.output.verdicts.map((v) => ({
          ...v,
          targetId: sentenceIds.includes(v.targetId)
            ? v.targetId
            : (sentenceIds.find((id) => id.endsWith(`-${v.targetId}`)) ??
              v.targetId),
        }));
        applyAuditorVerdicts(
          verdicts,
          allClaims(),
          newVerdicts,
          claimPatches,
          triggers,
          replanCounts,
          emit,
        );
      } else {
        const input = buildAuditorForClaims(proposed, allEvidence());
        const agent = AGENTS.auditor;
        const result = await agent.run({ ...agentCtxBase, input });
        spendUsd += result.usage.usd;
        applyAuditorVerdicts(
          result.output.verdicts,
          allClaims(),
          newVerdicts,
          claimPatches,
          triggers,
          replanCounts,
          emit,
        );
        // Idempotent: settles releases that skip the Investigator once Intel's evidence is accepted.
        {
          applyEngineVexAfterIntel(
            scenario,
            allClaims(),
            newClaims,
            ids,
            sink,
            allEvidence(),
            emit,
          );
        }
        if (
          scenario.kind === "repo" &&
          !scenario.releaseIds.some((r) =>
            releaseHasE1(r, allClaims(), scenario.cve),
          )
        ) {
          plan = applyRepoEarlyExitPlan(plan);
          status = "awaiting_approval";
          emit("run.completed", "engine", { reason: "component not present" });
        }
      }
    }
  } catch (err) {
    if (err instanceof SkipStep) {
      // Nothing to do for this plan step: mark it done without a model call.
    } else {
      stepFailed = true; // keep the plan step pending so the next request retries it (bounded by MAX_STEPS)
      emit("step.failed", actionAgent, {
        message: err instanceof Error ? err.message : String(err),
      });
      // A bad structured answer is retried like any failed step (max MAX_STEP_FAILURES, then skipped visibly);
      // it no longer ends the whole run (live run 28 Nov).
    }
  }

  applyGuardsOnNewClaims(
    newClaims,
    allEvidence(),
    claimPatches,
    triggers,
    replanCounts,
    emit,
  );

  // No decisions before Intel has queried OSV: with no evidence the table's default row reads "NOT_REPORTABLE",
  // a false all-clear (live run 29 Nov: Intel failed and the run showed NOT_REPORTABLE). Undecided until evidence.
  if (allEvidence().some((e) => e.kind === "OSV")) {
    recomputeDecisions(
      scenario,
      [...snap.claims, ...newClaims],
      snap.decisions,
      newDecisions,
      replanCounts,
      emit,
      awarenessAt,
      (v) => {
        awarenessAt = v;
      },
    );
  }

  if (planStep && !stepFailed && !keepStepPending) {
    plan = markStepDone(plan, planStep.id);
  } else if (planStep && stepFailed && plan) {
    // Retry a failed step at most MAX_STEP_FAILURES times, then skip it visibly (live run 28 Nov: one
    // crashing step was retried 30 times until the step cap).
    const failures = (planStep.failures ?? 0) + 1;
    const giveUp = failures >= MAX_STEP_FAILURES;
    plan = plan.map((s) =>
      s.id === planStep!.id
        ? { ...s, failures, status: giveUp ? ("skipped" as const) : s.status }
        : s,
    );
    if (giveUp) {
      emit("step.failed", "engine", {
        message: `Plan step ${planStep.id} (${planStep.agent}) skipped after ${failures} failed attempts`,
      });
    }
  }

  const persisted = await repo.persistStep({
    runId,
    runPatch: {
      status,
      plan,
      triggers,
      replanCounts,
      spendUsd,
      awarenessAt,
      fixAvailableAt,
      investigatorDone,
    },
    newEvidence,
    newClaims,
    claimPatches,
    newVerdicts,
    newDecisions,
    newReports,
    newEvents: eventDrafts,
  });

  return {
    ok: true,
    busy: false,
    events: persisted.events.slice(snap.events.length),
    run: persisted.run,
  };
}

function buildInvestigatorContext(
  snap: RunSnapshot,
  releaseId: string,
  claims: ClaimRow[],
): string {
  const blocks: string[] = [];
  const rejections = snap.verdicts.filter((v) => v.verdict === "rejected");
  for (const v of rejections) {
    blocks.push(
      `Auditor rejection: ${v.reason}${v.requiredEvidence ? ` | need: ${v.requiredEvidence}` : ""}`,
    );
  }
  for (const c of claims.filter(
    (c) => c.releaseId === releaseId || c.type === "KNOWN_EXPLOITED",
  )) {
    blocks.push(`${c.id} ${c.type}: ${c.statement}`);
  }
  return blocks.join("\n");
}

function applyGuardsOnNewClaims(
  newClaims: ClaimRow[],
  evidence: EvidenceRow[],
  claimPatches: PersistStepPayload["claimPatches"],
  triggers: string[],
  replanCounts: Record<string, number>,
  emit: (k: string, a: string, p: Record<string, unknown>) => void,
) {
  const idx = guardIndex(evidence);
  const violations = guardClaims(
    newClaims.map((c) => ({ ...c, id: c.id })),
    { evidenceIndex: idx },
  );
  for (const v of violations) {
    emit("guard.rejected", "engine", {
      code: v.code,
      message: v.message,
      targetId: v.targetId,
    });
    const claim = newClaims.find((c) => c.id === v.targetId);
    if (claim) {
      claim.status = "rejected";
      claimPatches.push({ id: claim.id, status: "rejected" });
      if (countReplan(replanCounts, claim.releaseId)) {
        triggers.push(`guard ${v.code} on ${v.targetId}: ${v.message}`);
      }
    }
  }
}

/**
 * Counts re-plans per release (CVE-level claims under "cve", report sentences under "reports") and returns
 * whether another re-plan is allowed. Past MAX_REPLANS no trigger is added: releases are escalated to a human
 * (recomputeDecisions) and nothing else loops, which caps spend.
 */
function countReplan(
  replanCounts: Record<string, number>,
  releaseId: string | undefined | null,
): boolean {
  const key = releaseId ?? "cve";
  replanCounts[key] = (replanCounts[key] ?? 0) + 1;
  return replanCounts[key] <= MAX_REPLANS;
}

function applyAuditorVerdicts(
  verdicts: PersistStepPayload["newVerdicts"],
  claims: ClaimRow[],
  newVerdicts: PersistStepPayload["newVerdicts"],
  claimPatches: PersistStepPayload["claimPatches"],
  triggers: string[],
  replanCounts: Record<string, number>,
  emit: (k: string, a: string, p: Record<string, unknown>) => void,
) {
  for (const v of verdicts) {
    newVerdicts.push(v);
    emit("audit.verdict", "auditor", {
      targetId: v.targetId,
      verdict: v.verdict,
      reason: v.reason,
    });
    const claim = claims.find((c) => c.id === v.targetId);
    if (!claim) {
      // Report sentences are not claims: a rejected sentence still sends the Reporting Officer back.
      if (v.verdict !== "accepted") {
        if (countReplan(replanCounts, "reports")) {
          triggers.push(
            `Auditor ${v.verdict} report sentence ${v.targetId}: ${v.requiredEvidence ?? v.reason}`,
          );
        }
        emit("replan.triggered", "auditor", {
          targetId: v.targetId,
          reason: v.reason,
        });
      }
      continue;
    }
    if (v.verdict === "accepted") {
      if (claim.type === "EXPOSURE" && claim.releaseId) {
        for (const older of claims) {
          if (
            older.type === "EXPOSURE" &&
            older.releaseId === claim.releaseId &&
            older.status === "accepted" &&
            older.id !== claim.id
          ) {
            claimPatches.push({
              id: older.id,
              status: "superseded",
              supersededBy: claim.id,
            });
            older.status = "superseded"; // so this step's decision already uses the new claim
          }
        }
      }
      claimPatches.push({ id: claim.id, status: "accepted" });
      if (claim.status === "proposed") claim.status = "accepted";
    } else {
      claimPatches.push({ id: claim.id, status: "rejected" });
      if (claim.status === "proposed") claim.status = "rejected";
      if (countReplan(replanCounts, claim.releaseId)) {
        triggers.push(
          `Auditor ${v.verdict} ${v.targetId}: ${v.requiredEvidence ?? v.reason}`,
        );
      }
      emit("replan.triggered", "auditor", {
        targetId: v.targetId,
        reason: v.reason,
      });
    }
  }
}

function applyEngineVexAfterIntel(
  scenario: ScenarioConfig,
  claims: ClaimRow[],
  newClaims: ClaimRow[],
  ids: ReturnType<typeof createIdCounters>,
  sink: EvidenceSink,
  evidence: EvidenceRow[],
  emit: (k: string, a: string, p: Record<string, unknown>) => void,
) {
  // "No E1" is only meaningful once Intel has actually queried OSV. Without OSV evidence the engine would
  // declare every release not affected — a false all-clear (seen in the first live run). Wait instead.
  if (!evidence.some((e) => e.kind === "OSV")) return;

  const drafts = buildEngineVexClaims({
    scenario,
    cve: scenario.cve,
    releaseIds: scenario.releaseIds,
    claims,
    packagePresent: (releaseId) =>
      sbomPurls(scenario, releaseId).some((p) =>
        matchesVulnerablePackage(scenario, p),
      ),
    // Cite Intel's SBOM evidence for the release; if Intel never read it, record the SBOM ourselves
    // (real file content), so the claim never cites an unrelated id.
    sbomEvidenceId: (releaseId) => {
      const hit = evidence.find(
        (e) =>
          e.kind === "SBOM" &&
          (e.subject as { releaseId?: string }).releaseId === releaseId,
      );
      if (hit) return hit.id;
      return sink.add({
        kind: "SBOM",
        subject: {
          productId: productIdForRelease(releaseId),
          releaseId,
          cve: scenario.cve,
        },
        source: {
          name: `CycloneDX SBOM ${releaseId}`,
          retrievedAt: new Date().toISOString(),
        },
        excerpt: sbomPurls(scenario, releaseId).join("\n"),
        reliability: "B",
        simulated: false,
      });
    },
  });
  // Cite everything the deterministic verdict relies on: the OSV query (match / no match for the alert CVE)
  // and, for "E1 but not known exploited", the KEV lookup (live run 28 Nov: the Auditor rightly objected
  // that "not exploited" cited no KEV evidence).
  const latest = (kind: string) =>
    [...evidence].reverse().find((e) => e.kind === kind)?.id;
  const osvId = latest("OSV");
  const kevId = latest("KEV");
  for (const d of drafts) {
    if (osvId) d.evidenceIds.push(osvId);
    if (d.vex === "under_investigation" && kevId) d.evidenceIds.push(kevId);
    const id = ids.nextClaim();
    const row: ClaimRow = { ...d, id, status: "accepted" };
    newClaims.push(row);
    emit("claim.proposed", "engine", {
      claimId: id,
      releaseId: d.releaseId,
      vex: d.vex,
      justification: d.justification,
      engine: true,
    });
  }
}

function recomputeDecisions(
  scenario: ScenarioConfig,
  claims: ClaimRow[],
  existing: RunSnapshot["decisions"],
  out: PersistStepPayload["newDecisions"],
  replanCounts: Record<string, number>,
  emit: (k: string, a: string, p: Record<string, unknown>) => void,
  awarenessAt: string | null,
  setAwareness: (v: string) => void,
) {
  for (const releaseId of scenario.releaseIds) {
    if ((replanCounts[releaseId] ?? 0) > MAX_REPLANS) {
      const prevEsc = existing.find((d) => d.releaseId === releaseId);
      if (prevEsc?.ruleRow === 0 && prevEsc.decision === "NEEDS_HUMAN_DECISION")
        continue; // already escalated
      const esc = escalate(releaseId);
      out.push({
        releaseId,
        decision: esc.decision,
        ruleRow: esc.ruleRow,
        rationale: esc.rationale,
        severeIncidentFlag: esc.severeIncidentFlag,
      });
      emit("release.escalated", "engine", { releaseId });
      continue;
    }
    const input = releaseDecisionInput(
      claims.map((c) => ({
        id: c.id,
        type: c.type,
        cve: c.cve,
        releaseId: c.releaseId ?? null,
        vex: c.vex ?? null,
        justification: c.justification ?? null,
        evidenceIds: c.evidenceIds,
        status: c.status,
      })),
      releaseId,
      scenario.cve,
    );
    const result = evaluate(input);
    const prev = existing.find((d) => d.releaseId === releaseId);
    // Compare the whole outcome, not just the decision name: live run 28 Nov, an accepted incident (E4) arrived
    // while gateway 3.1 was already REPORTABLE_CANDIDATE, so the severe-incident flag was silently dropped.
    if (
      !prev ||
      prev.decision !== result.decision ||
      prev.severeIncidentFlag !== result.severeIncidentFlag ||
      prev.ruleRow !== result.ruleRow
    ) {
      out.push({
        releaseId,
        decision: result.decision,
        ruleRow: result.ruleRow,
        rationale: result.rationale,
        severeIncidentFlag: result.severeIncidentFlag,
      });
      emit("decision.changed", "engine", {
        releaseId,
        decision: result.decision,
        severeIncidentFlag: result.severeIncidentFlag,
      });
      if (result.decision === "REPORTABLE_CANDIDATE" && !awarenessAt) {
        const now = new Date().toISOString();
        setAwareness(now);
        emit("clock.started", "engine", { awarenessAt: now });
      }
    }
  }
}
