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
import { StructuredOutputError } from "@/lib/infra/llm-structured";
import type { LanguageModel } from "ai";

import type { StructuredTransport } from "@/lib/infra/llm-structured";
import type { ModelSlot } from "@/lib/infra/llm-core";
import { buildToolRegistry } from "@/lib/tools/registry";
import { createToolDeps, type InjectedIncident } from "@/lib/tools/deps";
import { formatClaimId, formatEvidenceId, parseClaimId, parseEvidenceId } from "@/lib/shared/ids";
import type { EvidenceKind, PlanStep } from "@/lib/shared/schemas";

import {
  assertReportSentenceGuards,
  buildAuditorForClaims,
  buildAuditorForReports,
} from "./auditor-build";
import { RUN_LOCK_SECONDS } from "./lock";
import type { RunRepository } from "./persist";
import { createRunEvidenceSink } from "./run-evidence-sink";
import {
  buildInc0007,
  getScenario,
  portfolioSummary,
  type ScenarioConfig,
} from "./scenario";
import { overSpendCap, liveModeOn } from "./spend";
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
  globalE2,
  releasesNeedingInvestigator,
} from "./vex-engine";

const MAX_STEPS = 40;
const MAX_REPLANS = 3;

export type EngineStepOptions = {
  structuredTransport?: StructuredTransport;
  toolLoopTransport?: ToolLoopTransport;
  offlineTools?: boolean;
  incidentsByRun?: Map<string, InjectedIncident[]>;
  models?: Record<ModelSlot, LanguageModel>;
  /** Live budget check: gateway spend from /key/info (API supplies). */
  gatewaySpendUsd?: number | null;
};

function auditScope(task: string): "intel" | "exposure" | "remediation" | "report" {
  const t = task.toLowerCase();
  if (t.includes("report")) return "report";
  if (t.includes("remediation")) return "remediation";
  if (t.includes("exposure")) return "exposure";
  return "intel";
}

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

function markStepDone(plan: StoredPlanStep[] | null, stepId: string): StoredPlanStep[] | null {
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

function runStateSummary(snapshot: RunSnapshot): string {
  const accepted = snapshot.claims.filter((c) => c.status === "accepted").length;
  const proposed = snapshot.claims.filter((c) => c.status === "proposed").length;
  return `claims: ${snapshot.claims.length} (${accepted} accepted, ${proposed} proposed); verdicts: ${snapshot.verdicts.length}; decisions: ${snapshot.decisions.length}`;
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

  const scenario = getScenario(snap.run.scenario);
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
    return { ok: true, busy: false, events: paused.events.slice(snap.events.length), run: paused.run };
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

  const incidents =
    options.incidentsByRun ?? new Map<string, InjectedIncident[]>();
  if (!incidents.has(runId)) incidents.set(runId, []);

  const sink = createRunEvidenceSink(() => ids.nextEvidence(), newEvidence);

  const emit = (kind: string, agent: string, payload: Record<string, unknown>) => {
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
    }),
  );

  let actionAgent: AgentId | "engine" = "coordinator";
  let planStep: StoredPlanStep | null = null;
  if (!plan || triggers.length > 0) {
    actionAgent = "coordinator";
  } else {
    planStep = nextPending(plan);
    if (!planStep) {
      status = status === "drafting" ? "awaiting_approval" : status;
      if (status !== "awaiting_approval") status = "awaiting_approval";
    } else {
      actionAgent = planStep.agent;
    }
  }

  if (planStep === null && triggers.length === 0 && plan && !nextPending(plan)) {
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

  emit("agent.started", actionAgent, { step: planStep?.id });

  const agentCtxBase = {
    runId,
    tools: toolRegistry,
    emit: (e: { kind: string; agent: AgentId; payload: Record<string, unknown> }) =>
      emit(e.kind, e.agent, e.payload),
    budget: { maxCalls: 40, maxTokens: 500_000 },
    structuredTransport: options.structuredTransport,
    toolLoopTransport: options.toolLoopTransport,
    models: options.models,
  };

  const allEvidence = () => [...snap.evidence, ...newEvidence];
  const allClaims = () => [...snap.claims, ...newClaims];

  try {
    if (actionAgent === "coordinator") {
      const agent = AGENTS.coordinator;
      const result = await agent.run({
        ...agentCtxBase,
        input: {
          cve: scenario.cve,
          alertSummary: scenario.alertSummary,
          portfolioSummary: portfolioSummary(),
          runStateSummary: runStateSummary(snap),
          triggers,
        },
      });
      spendUsd += result.usage.usd;
      const out = result.output as CoordinatorOutput;
      plan = normalizePlan(out.steps);
      triggers.length = 0;
      status = "investigating";
      emit("plan.created", "coordinator", {
        steps: plan.length,
        rationale: out.rationale,
      });
    } else if (actionAgent === "intel") {
      const agent = AGENTS.intel;
      const result = await agent.run({
        ...agentCtxBase,
        input: { cve: scenario.cve, releaseIds: scenario.releaseIds },
      });
      spendUsd += result.usage.usd;
      const out = result.output as IntelOutput;
      for (const draft of out.claims) {
        const id = ids.nextClaim();
        const row: ClaimRow = { ...draft, id, agent: "intel", status: "proposed" };
        newClaims.push(row);
        emit("claim.proposed", "intel", { claimId: id, type: draft.type });
      }
    } else if (actionAgent === "investigator" && planStep) {
      const releaseId = planStep.releaseIds[0] ?? scenario.releaseIds[0]!;
      const claimsBlock = buildInvestigatorContext(snap, releaseId, allClaims());
      const agent = AGENTS.investigator;
      const result = await agent.run({
        ...agentCtxBase,
        input: {
          cve: scenario.cve,
          releaseId,
          claimsAndEvidence: claimsBlock,
          supplierAdvisory: scenario.supplierAdvisory,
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
        emit("evidence.injected", "engine", { incidentId: inc.id, releaseId });
        triggers.push(
          `INC-0007 injected on ${releaseId} — reassess exploitation`,
        );
      }
    } else if (actionAgent === "verifier" && planStep) {
      const releaseId = planStep.releaseIds[0]!;
      const component = allClaims().find(
        (c) =>
          c.status === "accepted" &&
          c.type === "COMPONENT_PRESENT" &&
          c.releaseId === releaseId,
      );
      const agent = AGENTS.verifier;
      const result = await agent.run({
        ...agentCtxBase,
        input: {
          cve: scenario.cve,
          releaseId,
          componentPurl: "pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1",
          contextNotes: component?.statement ?? "",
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
      if (result.output.verification.V1_advisory_rescan === "pass") {
        fixAvailableAt =
          fixAvailableAt ?? new Date("2026-06-02T00:00:00.000Z").toISOString();
      }
    } else if (actionAgent === "reporting") {
      const hasReportable = [...snap.decisions, ...newDecisions].some(
        (d) => d.decision === "REPORTABLE_CANDIDATE",
      );
      const agent = AGENTS.reporting;
      const clocks = awarenessAt
        ? computeClock(awarenessAt, fixAvailableAt ?? undefined)
        : null;
      const result = await agent.run({
        ...agentCtxBase,
        input: {
          cve: scenario.cve,
          hasReportableRelease: hasReportable,
          acceptedClaimsBlock: allClaims()
            .filter((c) => c.status === "accepted")
            .map((c) => `${c.id}: ${c.statement}`)
            .join("\n"),
          decisionsBlock: [...snap.decisions, ...newDecisions]
            .map((d) => `${d.releaseId}=${d.decision}`)
            .join("\n"),
          clocksBlock: clocks ? JSON.stringify(clocks) : "n/a",
          fleetBlock: "SIMULATED fleet counts from FLEET evidence",
        },
      });
      spendUsd += result.usage.usd;
      for (const report of result.output.reports) {
        const reportId = randomUUID();
        const sentences = report.sentences;
        const guardIssues = assertReportSentenceGuards(
          [{ id: reportId, kind: report.kind, sentences, bodyMd: "", status: "draft" }],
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
      const scope = auditScope(planStep.task);
      if (scope === "report") {
        const reports = [...snap.reports, ...newReports];
        const draftReports = reports.filter((r) => r.status === "draft");
        const input = buildAuditorForReports(
          draftReports,
          allClaims(),
          allEvidence(),
        );
        const agent = AGENTS.auditor;
        const result = await agent.run({ ...agentCtxBase, input });
        spendUsd += result.usage.usd;
        applyAuditorVerdicts(
          result.output.verdicts,
          allClaims(),
          newVerdicts,
          claimPatches,
          triggers,
          emit,
        );
      } else {
        const pending = pickClaimsForAudit(scope, allClaims());
        const input = buildAuditorForClaims(pending, allEvidence());
        const agent = AGENTS.auditor;
        const result = await agent.run({ ...agentCtxBase, input });
        spendUsd += result.usage.usd;
        applyAuditorVerdicts(
          result.output.verdicts,
          allClaims(),
          newVerdicts,
          claimPatches,
          triggers,
          emit,
        );
        if (scope === "intel") {
          applyEngineVexAfterIntel(
            scenario,
            allClaims(),
            newClaims,
            ids,
            newEvidence,
            allEvidence(),
            emit,
          );
        }
      }
    }
  } catch (err) {
    emit("step.failed", actionAgent, {
      message: err instanceof Error ? err.message : String(err),
    });
    if (err instanceof StructuredOutputError) {
      status = "failed";
    }
  }

  applyGuardsOnNewClaims(newClaims, allEvidence(), claimPatches, triggers, emit);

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

  if (planStep) {
    plan = markStepDone(plan, planStep.id);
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
  for (const c of claims.filter((c) => c.releaseId === releaseId || c.type === "KNOWN_EXPLOITED")) {
    blocks.push(`${c.id} ${c.type}: ${c.statement}`);
  }
  return blocks.join("\n");
}

function pickClaimsForAudit(scope: string, claims: ClaimRow[]): ClaimRow[] {
  return claims.filter((c) => {
    if (c.status !== "proposed") return false;
    if (scope === "intel") return c.agent === "intel";
    if (scope === "exposure") return c.type === "EXPOSURE" && c.agent === "investigator";
    if (scope === "remediation") return c.type === "REMEDIATION";
    return false;
  });
}

function applyGuardsOnNewClaims(
  newClaims: ClaimRow[],
  evidence: EvidenceRow[],
  claimPatches: PersistStepPayload["claimPatches"],
  triggers: string[],
  emit: (k: string, a: string, p: Record<string, unknown>) => void,
) {
  const idx = guardIndex(evidence);
  const violations = guardClaims(
    newClaims.map((c) => ({ ...c, id: c.id })),
    { evidenceIndex: idx },
  );
  for (const v of violations) {
    emit("guard.rejected", "engine", { code: v.code, message: v.message, targetId: v.targetId });
    const claim = newClaims.find((c) => c.id === v.targetId);
    if (claim) {
      claim.status = "rejected";
      claimPatches.push({ id: claim.id, status: "rejected" });
      triggers.push(`guard ${v.code} on ${v.targetId}`);
    }
  }
}

function applyAuditorVerdicts(
  verdicts: PersistStepPayload["newVerdicts"],
  claims: ClaimRow[],
  newVerdicts: PersistStepPayload["newVerdicts"],
  claimPatches: PersistStepPayload["claimPatches"],
  triggers: string[],
  emit: (k: string, a: string, p: Record<string, unknown>) => void,
) {
  for (const v of verdicts) {
    newVerdicts.push(v);
    emit("audit.verdict", "auditor", { targetId: v.targetId, verdict: v.verdict });
    const claim = claims.find((c) => c.id === v.targetId);
    if (!claim) continue;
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
          }
        }
      }
      claimPatches.push({ id: claim.id, status: "accepted" });
      if (claim.status === "proposed") claim.status = "accepted";
    } else {
      claimPatches.push({ id: claim.id, status: "rejected" });
      if (claim.status === "proposed") claim.status = "rejected";
      triggers.push(
        `Auditor ${v.verdict} ${v.targetId}: ${v.requiredEvidence ?? v.reason}`,
      );
      emit("replan.triggered", "auditor", { targetId: v.targetId, reason: v.reason });
    }
  }
}

function applyEngineVexAfterIntel(
  scenario: ScenarioConfig,
  claims: ClaimRow[],
  newClaims: ClaimRow[],
  ids: ReturnType<typeof createIdCounters>,
  newEvidence: EvidenceRow[],
  evidence: EvidenceRow[],
  emit: (k: string, a: string, p: Record<string, unknown>) => void,
) {
  const drafts = buildEngineVexClaims({
    cve: scenario.cve,
    releaseIds: scenario.releaseIds,
    claims,
    sbomEvidenceId: (releaseId) => {
      const hit = evidence.find(
        (e) =>
          e.kind === "SBOM" &&
          (e.subject as { releaseId?: string }).releaseId === releaseId,
      );
      return hit?.id ?? null;
    },
  });
  for (const d of drafts) {
    const id = ids.nextClaim();
    const row: ClaimRow = { ...d, id, status: "accepted" };
    newClaims.push(row);
    emit("claim.proposed", "engine", { claimId: id, engine: true });
  }

  if (globalE2(claims, scenario.cve)) {
    const need = releasesNeedingInvestigator(
      scenario.releaseIds,
      claims,
      scenario.cve,
    );
    void need;
  }
  void newEvidence;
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
    if ((replanCounts[releaseId] ?? 0) >= MAX_REPLANS) {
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
    if (!prev || prev.decision !== result.decision) {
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
      });
      if (result.decision === "REPORTABLE_CANDIDATE" && !awarenessAt) {
        const now = new Date().toISOString();
        setAwareness(now);
        emit("clock.started", "engine", { awarenessAt: now });
      }
    }
  }
}
