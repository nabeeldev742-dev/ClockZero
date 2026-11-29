import type { ChainEvent } from "./events";
import type { ApiEventsPayload } from "./ui-types";

/** Max idle ms between consecutive events at 1× playback (also divided by speed). */
export const REPLAY_MAX_GAP_MS_AT_1X = 1000;

/** Delay before showing the next event: original gap ÷ speed, capped so long live pauses stay watchable. */
export function replayGapDelayMs(
  prevAtISO: string | undefined,
  nextAtISO: string,
  speed: number,
): number {
  if (!prevAtISO || speed <= 0) return 0;
  const raw = Math.max(0, Date.parse(nextAtISO) - Date.parse(prevAtISO));
  const scaled = raw / speed;
  const cap = REPLAY_MAX_GAP_MS_AT_1X / speed;
  return Math.min(scaled, cap);
}

export type RevealedIds = {
  claimIds: Set<string>;
  reportIds: Set<string>;
  releaseIds: Set<string>;
};

export function collectRevealedIds(events: ChainEvent[]): RevealedIds {
  const claimIds = new Set<string>();
  const reportIds = new Set<string>();
  const releaseIds = new Set<string>();

  for (const ev of events) {
    const p = ev.payload;
    if (ev.kind === "claim.proposed" && typeof p.claimId === "string") {
      claimIds.add(p.claimId);
      if (typeof p.releaseId === "string") releaseIds.add(p.releaseId);
    }
    if (ev.kind === "report.drafted" && typeof p.reportId === "string") {
      reportIds.add(p.reportId);
    }
    if (ev.kind === "decision.changed" && typeof p.releaseId === "string") {
      releaseIds.add(p.releaseId);
    }
    if (ev.kind === "evidence.injected" && typeof p.releaseId === "string") {
      releaseIds.add(p.releaseId);
    }
    if (ev.kind === "audit.verdict" && typeof p.targetId === "string") {
      claimIds.add(p.targetId);
    }
  }
  return { claimIds, reportIds, releaseIds };
}

/** Build an ApiEventsPayload visible at a point in the replay (no early snapshot spoilers). */
export function filterReplayPayload(
  playedEvents: ChainEvent[],
  snapshot: Omit<ApiEventsPayload, "events">,
  playbackComplete: boolean,
): ApiEventsPayload {
  const revealed = collectRevealedIds(playedEvents);
  const claims = snapshot.claims.filter((c) => revealed.claimIds.has(c.id));
  const claimIdSet = new Set(claims.map((c) => c.id));
  const evidenceIds = new Set<string>();
  for (const c of claims) {
    for (const id of c.evidenceIds) evidenceIds.add(id);
    for (const id of c.counterEvidenceIds) evidenceIds.add(id);
  }
  return {
    events: playedEvents,
    run: {
      ...snapshot.run,
      status: playbackComplete ? snapshot.run.status : "running",
    },
    claims,
    evidence: snapshot.evidence.filter((e) => evidenceIds.has(e.id)),
    verdicts: snapshot.verdicts.filter((v) => claimIdSet.has(v.targetId)),
    decisions: snapshot.decisions.filter((d) => revealed.releaseIds.has(d.releaseId)),
    reports: snapshot.reports.filter((r) => revealed.reportIds.has(r.id)),
    plan: snapshot.plan,
    cve: snapshot.cve,
    scenario: snapshot.scenario,
    mode: "replay",
    repo: snapshot.repo ?? null,
    matrix: snapshot.matrix.map((cell) =>
      revealed.releaseIds.has(cell.releaseId)
        ? cell
        : {
            ...cell,
            vex: null,
            decision: null,
            rationale: null,
            severeIncidentFlag: false,
          },
    ),
  };
}