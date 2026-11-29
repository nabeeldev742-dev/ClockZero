import type { ChainEvent } from "./events";
import type {
  ApiEventsPayload,
  ClaimView,
  TimelineCardView,
  TimelineNoteView,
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

function summarizeArgs(args: unknown): string | undefined {
  if (args === undefined || args === null) return undefined;
  const s = JSON.stringify(args);
  return s.length > 120 ? `${s.slice(0, 117)}…` : s;
}

export function eventToNote(ev: ChainEvent): TimelineNoteView | null {
  const p = ev.payload;
  switch (ev.kind) {
    case "plan.created":
      return {
        kind: ev.kind,
        title:
          ev.agent === "engine"
            ? "Engine appended plan steps"
            : "Plan published",
        body: [
          typeof p.steps === "number" ? `${p.steps} steps` : undefined,
          typeof p.rationale === "string" ? p.rationale : undefined,
        ]
          .filter(Boolean)
          .join(" — "),
        tone: ev.agent === "engine" ? "info" : "neutral",
      };
    case "replan.triggered":
      return {
        kind: ev.kind,
        title: "Re-plan triggered",
        body:
          typeof p.reason === "string"
            ? p.reason
            : String(p.targetId ?? "Auditor requested follow-up"),
        tone: "warning",
      };
    case "guard.rejected":
      return {
        kind: ev.kind,
        title: "Guard rejected claim",
        body: String(p.reason ?? p.message ?? ""),
        tone: "danger",
      };
    case "decision.changed":
      return {
        kind: ev.kind,
        title: "CRA decision",
        body: `${String(p.releaseId ?? "?")} → ${String(p.decision ?? "?").replace(/_/g, " ")}`,
        tone:
          p.decision === "REPORTABLE_CANDIDATE"
            ? "danger"
            : p.decision === "NOT_REPORTABLE_CONTESTED"
              ? "warning"
              : "neutral",
      };
    case "clock.started":
      return {
        kind: ev.kind,
        title: "24h/72h clock started",
        body: `Awareness at ${String(p.awarenessAt ?? "")}`,
        tone: "danger",
      };
    case "evidence.injected":
      return {
        kind: ev.kind,
        title: "Evidence injected (SIMULATED)",
        body: [
          typeof p.incidentId === "string" ? p.incidentId : undefined,
          typeof p.releaseId === "string" ? p.releaseId : undefined,
        ]
          .filter(Boolean)
          .join(" · "),
        tone: "info",
      };
    case "report.drafted":
      return {
        kind: ev.kind,
        title: "Report drafted",
        body: `${String(p.kind ?? "report").replace(/_/g, " ")} · ${String(p.reportId ?? "")}`,
        tone: "neutral",
      };
    case "step.failed":
      return {
        kind: ev.kind,
        title: "Step failed",
        body: String(p.message ?? "Unknown error"),
        tone: "danger",
      };
    case "run.created":
      return {
        kind: ev.kind,
        title: "Run created",
        body: `${String(p.scenario ?? "")} · ${String(p.cve ?? "")} · ${String(p.mode ?? "")}`,
        tone: "neutral",
      };
    case "release.escalated":
      return {
        kind: ev.kind,
        title: "Needs human decision",
        body: String(p.releaseId ?? ""),
        tone: "warning",
      };
    case "run.paused_budget":
      return {
        kind: ev.kind,
        title: "Budget cap",
        body: "Run paused — spend cap reached",
        tone: "danger",
      };
    default:
      return null;
  }
}

function isEngineKind(kind: ChainEvent["kind"]): boolean {
  return [
    "run.created",
    "decision.changed",
    "clock.started",
    "evidence.injected",
    "release.escalated",
    "guard.rejected",
    "step.failed",
    "run.paused_budget",
    "plan.created",
  ].includes(kind);
}

function newCard(ev: ChainEvent): TimelineCardView {
  return {
    key: `seq-${ev.seq}`,
    agent: ev.agent,
    role: ev.agent === "engine" ? ENGINE_ROLE : roleFor(ev.agent),
    isEngine: ev.agent === "engine",
    working: false,
    toolCalls: [],
    claimIds: [],
    verdicts: [],
    notes: [],
    engineKinds: ev.agent === "engine" ? [ev.kind] : [],
    at: ev.at,
  };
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

  const ensureEngine = (ev: ChainEvent) => {
    if (card?.isEngine) return;
    flush();
    card = newCard(ev);
  };

  for (const ev of events) {
    if (ev.kind === "agent.started") {
      flush();
      card = newCard(ev);
    } else if (ev.agent === "engine" && isEngineKind(ev.kind)) {
      ensureEngine(ev);
    } else if (
      !card &&
      (ev.kind === "plan.created" ||
        ev.kind === "replan.triggered" ||
        ev.kind === "tool.called")
    ) {
      card = newCard(ev);
    }

    if (!card) continue;

    const p = ev.payload;
    const note = eventToNote(ev);
    if (note) card.notes.push(note);

    if (ev.kind === "tool.called") {
      const tool = String(p.tool ?? "tool");
      const call: ToolCallView = {
        tool,
        toolArgs: summarizeArgs(p.args),
      };
      card.toolCalls.push(call);
      if (tool === "repo.fetch" && typeof p.files === "number") {
        card.notes.push({
          kind: "repo.fetch",
          title: "Repository intake",
          body: `Fetched ${p.files} files`,
          tone: "info",
        });
      }
      if (tool === "sbom.resolve" && typeof p.releases === "number") {
        card.notes.push({
          kind: "sbom.resolve",
          title: "Dependency resolution",
          body: `Resolving SBOM for ${p.releases} release(s)…`,
          tone: "info",
        });
      }
    }
    if (ev.kind === "tool.result") {
      const tool = String(p.tool ?? "tool");
      let matched = false;
      for (let i = card.toolCalls.length - 1; i >= 0; i--) {
        const entry = card.toolCalls[i]!;
        if (entry.tool === tool && entry.durationMs === undefined) {
          entry.durationMs =
            typeof p.durationMs === "number" ? p.durationMs : undefined;
          entry.ok = p.ok !== false;
          entry.fallbackUsed = p.fallbackUsed === true;
          entry.unavailable = p.error === "unavailable";
          matched = true;
          break;
        }
      }
      if (!matched) {
        card.toolCalls.push({
          tool,
          durationMs: typeof p.durationMs === "number" ? p.durationMs : undefined,
          ok: p.ok !== false,
          fallbackUsed: p.fallbackUsed === true,
          unavailable: p.error === "unavailable",
        });
      }
      if (tool === "sbom.resolve" && p.ok !== false && typeof p.components === "number") {
        card.notes.push({
          kind: "sbom.resolve",
          title: "Dependency resolution",
          body: `Resolved ${p.components} components via deps.dev`,
          tone: "info",
        });
      }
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
    const blocked = timelineCard.verdicts.find(
      (v) => v.verdict === "rejected" || v.verdict === "needs_more_evidence",
    );
    if (blocked) {
      for (let j = i + 1; j < cards.length; j++) {
        if (
          cards[j]!.agent === "investigator" ||
          cards[j]!.agent === "coordinator"
        ) {
          timelineCard.reinvestigateSeq = j;
          break;
        }
      }
    }
  }

  void claims;
  return cards;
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

export function decisionBadgeTone(
  decision: string | null,
): "neutral" | "danger" | "warning" | "muted" | "reportable" | "accepted" {
  if (!decision) return "muted";
  if (decision === "REPORTABLE_CANDIDATE") return "reportable";
  if (decision === "NOT_REPORTABLE_CONTESTED") return "warning";
  if (decision === "NOT_REPORTABLE") {
    return "accepted";
  }
  return "neutral";
}