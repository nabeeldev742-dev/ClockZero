import type { ChainEvent } from "./events";
import type {
  ApiEventsPayload,
  ClaimView,
  TimelineCardView,
  ToolCallView,
} from "./ui-types";
import { AGENT_ROLES } from "./ui-types";

const ENGINE_ROLE = AGENT_ROLES.engine ?? "Deterministic rules and clocks";

const TERMINAL = new Set([
  "awaiting_approval",
  "completed",
  "failed",
  "paused_budget",
]);

export function runIsActive(status: string): boolean {
  return !TERMINAL.has(status);
}

function roleFor(agent: string): string {
  return AGENT_ROLES[agent] ?? "Agent action";
}

export function buildTimelineCards(
  events: ChainEvent[],
  claims: ClaimView[],
  runStatus: string,
): TimelineCardView[] {
  const cards: TimelineCardView[] = [];
  let card: TimelineCardView | null = null;

  const flush = () => {
    if (card) cards.push(card);
    card = null;
  };

  for (const ev of events) {
    if (ev.kind === "agent.started" || (ev.agent === "engine" && isEngineKind(ev.kind))) {
      flush();
      card = {
        key: `seq-${ev.seq}`,
        agent: ev.agent,
        role: ev.agent === "engine" ? ENGINE_ROLE : roleFor(ev.agent),
        isEngine: ev.agent === "engine",
        working: false,
        toolCalls: [],
        claimIds: [],
        verdicts: [],
        engineKinds: ev.agent === "engine" ? [ev.kind] : [],
        at: ev.at,
      };
    } else if (!card && ev.agent === "engine") {
      card = {
        key: `seq-${ev.seq}`,
        agent: ev.agent,
        role: ENGINE_ROLE,
        isEngine: true,
        working: false,
        toolCalls: [],
        claimIds: [],
        verdicts: [],
        engineKinds: [ev.kind],
        at: ev.at,
      };
    }

    if (!card) continue;

    const p = ev.payload;
    if (ev.kind === "tool.result") {
      const tool = String(p.tool ?? "tool");
      const call: ToolCallView = {
        tool,
        durationMs: typeof p.durationMs === "number" ? p.durationMs : undefined,
        ok: p.ok !== false,
        fallbackUsed: p.fallbackUsed === true,
        unavailable: p.error === "unavailable",
      };
      card.toolCalls.push(call);
    }
    if (ev.kind === "claim.proposed" && typeof p.claimId === "string") {
      card.claimIds.push(p.claimId);
    }
    if (ev.kind === "audit.verdict") {
      card.verdicts.push({
        targetId: String(p.targetId ?? ""),
        verdict: String(p.verdict ?? ""),
        reason: String(p.reason ?? ""),
        requiredEvidence:
          typeof p.requiredEvidence === "string" ? p.requiredEvidence : undefined,
      });
    }
    if (ev.agent === "engine" && !card.engineKinds.includes(ev.kind)) {
      card.engineKinds.push(ev.kind);
    }
  }
  flush();

  if (cards.length > 0 && runIsActive(runStatus)) {
    const last = cards[cards.length - 1]!;
    if (!last.isEngine && last.verdicts.length === 0 && last.claimIds.length === 0) {
      last.working = true;
    }
  }

  for (let i = 0; i < cards.length; i++) {
    const timelineCard = cards[i]!;
    const rejected = timelineCard.verdicts.find((v) => v.verdict === "rejected");
    if (rejected) {
      for (let j = i + 1; j < cards.length; j++) {
        if (cards[j]!.agent === "investigator" || cards[j]!.agent === "coordinator") {
          timelineCard.reinvestigateSeq = j;
          break;
        }
      }
    }
  }

  void claims;
  return cards;
}

function isEngineKind(kind: ChainEvent["kind"]): boolean {
  return [
    "decision.changed",
    "clock.started",
    "evidence.injected",
    "release.escalated",
    "guard.rejected",
    "step.failed",
    "run.paused_budget",
  ].includes(kind);
}

export function claimsById(claims: ClaimView[]): Map<string, ClaimView> {
  return new Map(claims.map((c) => [c.id, c]));
}

export function evidenceById(payload: ApiEventsPayload) {
  return new Map(payload.evidence.map((e) => [e.id, e]));
}

export function hasReportableRelease(payload: ApiEventsPayload): boolean {
  return payload.decisions.some((d) => d.decision === "REPORTABLE_CANDIDATE");
}