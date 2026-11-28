import { randomUUID } from "node:crypto";

import { hashEvent, verifyChain, GENESIS } from "@/lib/domain/hashchain";
import type { ChainEvent } from "@/lib/shared/events";
import { formatClaimId, formatEvidenceId, parseClaimId, parseEvidenceId } from "@/lib/shared/ids";

import { isLockHeld } from "./lock";
import type { CreateRunInput, RunRepository } from "./persist";
import type {
  PersistStepPayload,
  RunRow,
  RunSnapshot,
} from "./types";

export class MemoryRunRepository implements RunRepository {
  private runs = new Map<string, RunRow>();
  private byRepoCache = new Map<string, string>();
  private events = new Map<string, ChainEvent[]>();
  private evidence = new Map<string, Map<string, RunSnapshot["evidence"][0]>>();
  private claims = new Map<string, RunSnapshot["claims"]>();
  private verdicts = new Map<string, RunSnapshot["verdicts"]>();
  private decisions = new Map<string, RunSnapshot["decisions"]>();
  private reports = new Map<string, RunSnapshot["reports"]>();

  async findRecentRepoRun(input: {
    repoKey: string;
    sha: string;
    cve: string;
    withinHours: number;
  }): Promise<RunRow | null> {
    const key = `${input.repoKey}@${input.sha}:${input.cve}`;
    const runId = this.byRepoCache.get(key);
    if (!runId) return null;
    const run = this.runs.get(runId);
    if (!run) return null;
  if (
      run.status !== "awaiting_approval" &&
      run.status !== "completed"
    ) {
      return null;
    }
    return structuredClone(run);
  }

  async createRun(input: CreateRunInput): Promise<RunRow> {
    const id = randomUUID();
    const run: RunRow = {
      id,
      orgId: input.orgId,
      scenario: input.scenario,
      cve: input.cve,
      mode: input.mode,
      status: "created",
      awarenessAt: null,
      fixAvailableAt: null,
      plan: null,
      triggers: [],
      replanCounts: {},
      stepCount: 0,
      spendUsd: 0,
      lockUntil: null,
      investigatorDone: {},
      config: input.config ?? null,
    };
    this.runs.set(id, run);
    if (input.config?.repo) {
      const key = `${input.config.repo.owner}/${input.config.repo.repo}@${input.config.repo.sha}:${input.cve}`;
      this.byRepoCache.set(key, id);
    }
    this.events.set(id, []);
    this.evidence.set(id, new Map());
    this.claims.set(id, []);
    this.verdicts.set(id, []);
    this.decisions.set(id, []);
    this.reports.set(id, []);
    return structuredClone(run);
  }

  async getSnapshot(runId: string): Promise<RunSnapshot | null> {
    const run = this.runs.get(runId);
    if (!run) return null;
    return {
      run: structuredClone(run),
      events: structuredClone(this.events.get(runId) ?? []),
      evidence: [...(this.evidence.get(runId)?.values() ?? [])],
      claims: structuredClone(this.claims.get(runId) ?? []),
      verdicts: structuredClone(this.verdicts.get(runId) ?? []),
      decisions: structuredClone(this.decisions.get(runId) ?? []),
      reports: structuredClone(this.reports.get(runId) ?? []),
    };
  }

  async tryAcquireLock(runId: string, seconds: number): Promise<RunRow | "busy"> {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`Run not found: ${runId}`);

    if (isLockHeld(run.lockUntil)) {
      return "busy";
    }

    const lockUntil = new Date(Date.now() + seconds * 1000).toISOString();
    run.lockUntil = lockUntil;
    return structuredClone(run);
  }

  async persistStep(payload: PersistStepPayload): Promise<RunSnapshot> {
    const run = this.runs.get(payload.runId);
    if (!run) throw new Error(`Run not found: ${payload.runId}`);

    const evMap = this.evidence.get(payload.runId)!;
    for (const row of payload.newEvidence) {
      evMap.set(row.id, row);
    }

    const claimList = this.claims.get(payload.runId)!;
    claimList.push(...payload.newClaims);
    for (const patch of payload.claimPatches) {
      const c = claimList.find((x) => x.id === patch.id);
      if (c) {
        c.status = patch.status;
        if (patch.supersededBy) c.supersededBy = patch.supersededBy;
      }
    }

    this.verdicts.get(payload.runId)!.push(...payload.newVerdicts);

    const decisions = this.decisions.get(payload.runId)!;
    for (const d of payload.newDecisions) {
      const idx = decisions.findIndex((x) => x.releaseId === d.releaseId);
      if (idx >= 0) decisions[idx] = d;
      else decisions.push(d);
    }

    this.reports.get(payload.runId)!.push(...payload.newReports);

    const prevEvents = this.events.get(payload.runId) ?? [];
    let prevHash = prevEvents.at(-1)?.hash ?? GENESIS;
    const chained: ChainEvent[] = [];
    for (const draft of payload.newEvents) {
      const hash = hashEvent(prevHash, draft);
      const row: ChainEvent = { ...draft, prevHash, hash };
      chained.push(row);
      prevHash = hash;
    }
    this.events.set(payload.runId, [...prevEvents, ...chained]);

    Object.assign(run, payload.runPatch);
    run.lockUntil = null;
    run.stepCount += 1;

    return (await this.getSnapshot(payload.runId))!;
  }

  async verifyEventChain(runId: string): Promise<{ ok: boolean; brokenAtSeq?: number }> {
    const events = this.events.get(runId) ?? [];
    return verifyChain(events);
  }

  async sumEstimatedSpendUsd(): Promise<number> {
    let sum = 0;
    for (const run of this.runs.values()) sum += run.spendUsd;
    return sum;
  }

  allocateEvidenceId(runId: string): string {
    return this.nextEvidenceId(runId);
  }

  allocateClaimId(runId: string): string {
    return this.nextClaimId(runId);
  }

  nextEvidenceId(runId: string): string {
    const evMap = this.evidence.get(runId);
    let max = 0;
    for (const id of evMap?.keys() ?? []) {
      const n = parseEvidenceId(id);
      if (n !== null) max = Math.max(max, n);
    }
    return formatEvidenceId(max + 1);
  }

  nextClaimId(runId: string): string {
    const list = this.claims.get(runId) ?? [];
    let max = 0;
    for (const c of list) {
      const n = parseClaimId(c.id);
      if (n !== null) max = Math.max(max, n);
    }
    return formatClaimId(max + 1);
  }

  /** Test helper: pre-seed evidence for fixture runs. */
  seedEvidence(runId: string, rows: RunSnapshot["evidence"]): void {
    const map = this.evidence.get(runId);
    if (!map) throw new Error("run missing");
    for (const row of rows) map.set(row.id, row);
  }
}

export function createMemoryRunRepository(): MemoryRunRepository {
  return new MemoryRunRepository();
}