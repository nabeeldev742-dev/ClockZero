import { and, desc, eq, gte, isNull, lt, or, sql } from "drizzle-orm";

import type { ScenarioConfig } from "@/lib/engine/scenario-types";

import { hashEvent, verifyChain, GENESIS } from "@/lib/domain/hashchain";
import type { ChainEvent } from "@/lib/shared/events";
import { formatClaimId, formatEvidenceId } from "@/lib/shared/ids";

import type { RunRepository } from "@/lib/engine/persist";
import type { ClaimRow, RunRow, RunSnapshot } from "@/lib/engine/types";

import { getDb } from "./client";
import {
  claims,
  decisions,
  events,
  evidence,
  reports,
  runs,
  verdicts,
} from "./schema";

function rowToRun(row: typeof runs.$inferSelect): RunRow {
  return {
    id: row.id,
    orgId: row.orgId,
    scenario: row.scenario,
    cve: row.cve,
    mode: row.mode as RunRow["mode"],
    status: row.status as RunRow["status"],
    awarenessAt: row.awarenessAt
      ? new Date(row.awarenessAt).toISOString()
      : null,
    fixAvailableAt: row.fixAvailableAt
      ? new Date(row.fixAvailableAt).toISOString()
      : null,
    plan: (row.plan as RunRow["plan"]) ?? null,
    triggers: (row.triggers as string[]) ?? [],
    replanCounts: (row.replanCounts as Record<string, number>) ?? {},
    stepCount: row.stepCount,
    spendUsd: Number(row.spendUsd ?? 0),
    lockUntil: row.lockUntil ? new Date(row.lockUntil).toISOString() : null,
    investigatorDone: {},
    config: (row.config as ScenarioConfig | null) ?? null,
    createdAt: row.createdAt
      ? new Date(row.createdAt).toISOString()
      : null,
  };
}

export function createDrizzleRunRepository(): RunRepository {
  const db = getDb();

  return {
    async findRecentRepoRun({ repoKey, sha, cve, withinHours }) {
      const since = new Date(Date.now() - withinHours * 3600_000).toISOString();
      const rows = await db
        .select()
        .from(runs)
        .where(
          and(
            eq(runs.cve, cve),
            gte(runs.createdAt, since),
            or(
              eq(runs.status, "awaiting_approval"),
              eq(runs.status, "completed"),
            ),
          ),
        )
        .orderBy(desc(runs.createdAt))
        .limit(20);
      for (const row of rows) {
        const cfg = row.config as ScenarioConfig | null;
        if (!cfg?.repo) continue;
        const key = `${cfg.repo.owner}/${cfg.repo.repo}`;
        if (key === repoKey && cfg.repo.sha === sha) return rowToRun(row);
      }
      return null;
    },

    async createRun(input) {
      const [row] = await db
        .insert(runs)
        .values({
          orgId: input.orgId,
          scenario: input.scenario,
          cve: input.cve,
          mode: input.mode,
          status: "created",
          config: input.config ?? null,
        })
        .returning();
      if (!row) throw new Error("insert run failed");
      return rowToRun(row);
    },

    async getSnapshot(runId) {
      const runRows = await db
        .select()
        .from(runs)
        .where(eq(runs.id, runId))
        .limit(1);
      const run = runRows[0];
      if (!run) return null;

      const evRows = await db
        .select()
        .from(evidence)
        .where(eq(evidence.runId, runId));
      const claimRows = await db
        .select()
        .from(claims)
        .where(eq(claims.runId, runId));
      const eventRows = await db
        .select()
        .from(events)
        .where(eq(events.runId, runId))
        .orderBy(events.seq);
      const verdictRows = await db
        .select()
        .from(verdicts)
        .where(eq(verdicts.runId, runId));
      const decisionRows = await db
        .select()
        .from(decisions)
        .where(eq(decisions.runId, runId));
      const reportRows = await db
        .select()
        .from(reports)
        .where(eq(reports.runId, runId));

      const snapshot: RunSnapshot = {
        run: rowToRun(run),
        events: eventRows.map((e) => ({
          seq: e.seq,
          at: e.at,
          agent: e.agent as ChainEvent["agent"],
          kind: e.kind as ChainEvent["kind"],
          payload: e.payload as Record<string, unknown>,
          prevHash: e.prevHash,
          hash: e.hash,
        })),
        evidence: evRows.map((e) => ({
          id: e.id,
          kind: e.kind,
          subject: e.subject as Record<string, unknown>,
          source: e.source as Record<string, unknown>,
          excerpt: e.excerpt,
          location: e.location as Record<string, unknown> | null,
          sha256: e.sha256,
          reliability: e.reliability,
          simulated: e.simulated,
          fallbackUsed: e.fallbackUsed,
        })),
        claims: claimRows.map(mapClaimRow),
        verdicts: verdictRows.map((v) => ({
          targetId: v.targetId,
          verdict: v.verdict as "accepted" | "rejected" | "needs_more_evidence",
          reason: v.reason,
          requiredEvidence: v.requiredEvidence ?? undefined,
        })),
        decisions: decisionRows.map((d) => ({
          releaseId: d.releaseId,
          decision: d.decision as RunSnapshot["decisions"][0]["decision"],
          ruleRow: d.ruleRow,
          rationale: d.rationale,
          severeIncidentFlag: d.severeIncidentFlag,
        })),
        reports: reportRows.map((r) => ({
          id: r.id,
          kind: r.kind as RunSnapshot["reports"][0]["kind"],
          sentences: r.sentences as RunSnapshot["reports"][0]["sentences"],
          bodyMd: r.bodyMd,
          status: r.status as "draft" | "approved",
          approvedBy: r.approvedBy ?? null,
          approvedAt: r.approvedAt
            ? new Date(r.approvedAt).toISOString()
            : null,
        })),
      };
      return snapshot;
    },

    async tryAcquireLock(runId, seconds) {
      // One atomic statement (§12.2 step 1): two concurrent requests can never both get the lock.
      const updated = await db
        .update(runs)
        .set({ lockUntil: sql`now() + make_interval(secs => ${seconds})` })
        .where(
          and(
            eq(runs.id, runId),
            or(isNull(runs.lockUntil), lt(runs.lockUntil, sql`now()`)),
          ),
        )
        .returning();
      return updated[0] ? rowToRun(updated[0]) : "busy";
    },

    async persistStep(payload) {
      const snap = await this.getSnapshot(payload.runId);
      if (!snap) throw new Error("run missing");

      await db.transaction(async (tx) => {
        const prevEvents = snap.events;
        let prevHash = prevEvents.at(-1)?.hash ?? GENESIS;
        let seq = prevEvents.length;

        for (const ev of payload.newEvidence) {
          await tx.insert(evidence).values({
            runId: payload.runId,
            id: ev.id,
            orgId: snap.run.orgId,
            kind: ev.kind,
            subject: ev.subject,
            source: ev.source,
            excerpt: ev.excerpt,
            location: ev.location ?? null,
            sha256: ev.sha256,
            reliability: ev.reliability,
            simulated: ev.simulated,
            fallbackUsed: ev.fallbackUsed,
          });
        }

        for (const c of payload.newClaims) {
          await tx.insert(claims).values({
            runId: payload.runId,
            id: c.id,
            orgId: snap.run.orgId,
            agent: c.agent,
            type: c.type,
            cve: c.cve,
            releaseId: c.releaseId ?? null,
            statement: c.statement,
            vex: c.vex ?? null,
            justification: c.justification ?? null,
            evidenceIds: c.evidenceIds,
            counterEvidenceIds: c.counterEvidenceIds,
            openQuestions: c.openQuestions,
            confidence: c.confidence,
            status: c.status,
          });
        }

        for (const patch of payload.claimPatches) {
          await tx
            .update(claims)
            .set({
              status: patch.status,
              supersededBy: patch.supersededBy ?? null,
            })
            .where(
              sql`${claims.runId} = ${payload.runId} AND ${claims.id} = ${patch.id}`,
            );
        }

        for (const v of payload.newVerdicts) {
          await tx.insert(verdicts).values({
            orgId: snap.run.orgId,
            runId: payload.runId,
            targetId: v.targetId,
            verdict: v.verdict,
            reason: v.reason,
            requiredEvidence: v.requiredEvidence ?? null,
          });
        }

        for (const d of payload.newDecisions) {
          await tx
            .insert(decisions)
            .values({
              orgId: snap.run.orgId,
              runId: payload.runId,
              releaseId: d.releaseId,
              decision: d.decision,
              ruleRow: d.ruleRow,
              rationale: d.rationale,
              severeIncidentFlag: d.severeIncidentFlag,
            })
            .onConflictDoUpdate({
              target: [decisions.runId, decisions.releaseId],
              set: {
                decision: d.decision,
                ruleRow: d.ruleRow,
                rationale: d.rationale,
                severeIncidentFlag: d.severeIncidentFlag,
              },
            });
        }

        for (const r of payload.newReports) {
          await tx.insert(reports).values({
            id: r.id, // must match the reportId in the report.drafted event (latestReports relies on it)
            orgId: snap.run.orgId,
            runId: payload.runId,
            kind: r.kind,
            bodyMd: r.bodyMd,
            sentences: r.sentences,
            status: r.status,
          });
        }

        for (const draft of payload.newEvents) {
          seq += 1;
          const hash = hashEvent(prevHash, { ...draft, seq });
          await tx.insert(events).values({
            orgId: snap.run.orgId,
            runId: payload.runId,
            seq,
            at: draft.at,
            agent: draft.agent,
            kind: draft.kind,
            payload: draft.payload,
            prevHash,
            hash,
          });
          prevHash = hash;
        }

        await tx
          .update(runs)
          .set({
            status: payload.runPatch.status ?? snap.run.status,
            awarenessAt: payload.runPatch.awarenessAt ?? snap.run.awarenessAt,
            fixAvailableAt:
              payload.runPatch.fixAvailableAt ?? snap.run.fixAvailableAt,
            plan: payload.runPatch.plan ?? snap.run.plan,
            triggers: payload.runPatch.triggers ?? snap.run.triggers,
            replanCounts:
              payload.runPatch.replanCounts ?? snap.run.replanCounts,
            stepCount: snap.run.stepCount + 1,
            spendUsd: String(
              (payload.runPatch.spendUsd ?? snap.run.spendUsd).toFixed(6),
            ),
            lockUntil: null,
          })
          .where(eq(runs.id, payload.runId));
      });

      return (await this.getSnapshot(payload.runId))!;
    },

    async verifyEventChain(runId) {
      const snap = await this.getSnapshot(runId);
      if (!snap) return { ok: false, brokenAtSeq: 0 };
      return verifyChain(snap.events);
    },

    async sumEstimatedSpendUsd() {
      const rows = await db.select({ s: runs.spendUsd }).from(runs);
      return rows.reduce((acc, r) => acc + Number(r.s ?? 0), 0);
    },

    allocateEvidenceId(runId) {
      void runId;
      return formatEvidenceId(1);
    },

    allocateClaimId(runId) {
      void runId;
      return formatClaimId(1);
    },
  };
}

function mapClaimRow(row: typeof claims.$inferSelect): ClaimRow {
  return {
    id: row.id,
    agent: row.agent,
    type: row.type as ClaimRow["type"],
    cve: row.cve,
    releaseId: row.releaseId ?? undefined,
    statement: row.statement,
    vex: (row.vex as ClaimRow["vex"]) ?? undefined,
    justification:
      (row.justification as ClaimRow["justification"]) ?? undefined,
    evidenceIds: row.evidenceIds,
    counterEvidenceIds: row.counterEvidenceIds,
    openQuestions: row.openQuestions,
    confidence: row.confidence as ClaimRow["confidence"],
    status: row.status as ClaimRow["status"],
  };
}
