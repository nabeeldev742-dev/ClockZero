import type { AgentOrbId, AgentOrbState } from "./agent-ui";
import { chainAgentToOrb } from "./agent-ui";

import type { ChainEvent } from "./events";
import type { VexStatus } from "./schemas";
import { fleetUnitsForReleases } from "./fleet-display";
import type {
  ApiEventsPayload,
  ClaimView,
  DecisionView,
  MatrixCellView,
} from "./ui-types";

const STAGE_AGENTS: AgentOrbId[] = [
  "coordinator",
  "intel",
  "investigator",
  "verifier",
  "reporting",
];

export type PhaseId =
  | "plan"
  | "intel"
  | "audit"
  | "investigate"
  | "verify"
  | "report";

export type PhaseRailItem = {
  id: PhaseId;
  label: string;
  bar: string;
  caption: string;
  captionClass?: string;
  active?: boolean;
};

export type PortfolioTileView = {
  releaseId: string;
  title: string;
  status: "REPORTABLE" | "CONTESTED" | "CLEAR";
  subtitle: string;
  chips: { label: string; tone?: "sim" | "hot" | "default" }[];
  borderClass: string;
};

export type KeyMomentView = {
  id: string;
  title: string;
  body: string;
  tone: "blue" | "simulated" | "rejected" | "clock";
  evidenceIds: string[];
  claimId?: string;
  evidenceLinkLabel?: string;
};

export type ReportSentenceSection = "finding" | "exploitation" | "impact";

const AGENT_ORDER: AgentOrbId[] = [
  "coordinator",
  "intel",
  "investigator",
  "auditor",
  "verifier",
  "reporting",
  "law",
  "human",
];

export function deriveActiveChainAgent(events: ChainEvent[]): string | null {
  let active: string | null = null;
  for (const ev of events) {
    if (ev.kind === "agent.started" && ev.agent !== "engine") {
      active = ev.agent;
    }
  }
  return active;
}

export function deriveAgentOrbStates(
  events: ChainEvent[],
  runStatus: string,
): Record<AgentOrbId, AgentOrbState> {
  const started = new Set<string>();
  const active = deriveActiveChainAgent(events);
  let lastRejectedAt = -1;
  let lastReplanAt = -1;

  for (const ev of events) {
    if (ev.kind === "agent.started") started.add(ev.agent);
    if (ev.kind === "audit.verdict" && ev.payload.verdict === "rejected") {
      lastRejectedAt = ev.seq;
    }
    if (ev.kind === "replan.triggered") lastReplanAt = ev.seq;
  }

  const terminal = ["completed", "failed", "awaiting_approval"].includes(runStatus);
  const states = {} as Record<AgentOrbId, AgentOrbState>;

  for (const id of AGENT_ORDER) {
    const chainId = id === "law" ? "engine" : id === "human" ? "human" : id;
    if (id === "human") {
      states[id] =
        runStatus === "awaiting_approval"
          ? "working"
          : runStatus === "completed"
            ? "done"
            : "waiting";
      continue;
    }
    if (id === "law") {
      states[id] = events.some((e) => e.agent === "engine") ? "done" : "waiting";
      continue;
    }
    const auditorTouched = events.some((e) => e.agent === "auditor");
    if (!started.has(chainId) && id !== "auditor") {
      states[id] = "waiting";
      continue;
    }
    if (id === "auditor") {
      if (lastRejectedAt > 0 && active === "auditor") {
        states[id] = "sent_back";
      } else if (active === "auditor" && !terminal) {
        states[id] = "working";
      } else if (auditorTouched) {
        states[id] = "done";
      } else {
        states[id] = "waiting";
      }
      continue;
    }
    if (id === "coordinator" && lastReplanAt > 0 && lastReplanAt >= lastRejectedAt) {
      states[id] =
        active === "coordinator" ? "working" : sentBackOrDone(active, chainId, terminal);
      if (lastReplanAt > lastRejectedAt && active !== "coordinator") {
        states[id] = "sent_back";
      }
      continue;
    }
    if (active === chainId && !terminal) {
      states[id] = "working";
    } else if (started.has(chainId)) {
      states[id] = "done";
    } else {
      states[id] = "waiting";
    }
  }

  return states;
}

function sentBackOrDone(
  active: string | null,
  chainId: string,
  terminal: boolean,
): AgentOrbState {
  if (active === chainId && !terminal) return "working";
  return "done";
}

export function buildPhaseRail(
  events: ChainEvent[],
  claims: ClaimView[],
): PhaseRailItem[] {
  const hasPlan = events.some((e) => e.kind === "plan.created");
  const intelDone = events.some(
    (e) => e.agent === "intel" && e.kind === "claim.proposed",
  );
  const rejections = events.filter(
    (e) => e.kind === "audit.verdict" && e.payload.verdict === "rejected",
  ).length;
  const replans = events.filter((e) => e.kind === "replan.triggered").length;
  const invClaims = claims.filter(
    (c) => c.agent === "investigator" && c.type === "EXPOSURE",
  ).length;
  const verifierActive = deriveActiveChainAgent(events) === "verifier";
  const reportingStarted = events.some((e) => e.agent === "reporting");
  const active = deriveActiveChainAgent(events);

  const auditStarted = events.some((e) => e.kind === "audit.verdict");
  const draftsDone =
    events.some((e) => e.kind === "report.drafted") && active !== "reporting";
  const auditBar =
    rejections > 0
      ? `linear-gradient(90deg, #3DDC97 70%, #FF5C6C 70%)`
      : auditStarted
        ? "#3DDC97"
        : "#1F2737";

  return [
    {
      id: "plan",
      label: "Plan",
      bar: hasPlan ? "#3DDC97" : "#1F2737",
      caption: hasPlan ? "✓ steps published" : "pending",
    },
    {
      id: "intel",
      label: "Intel",
      bar: intelDone ? "#3DDC97" : active === "intel" ? "#7AA2FF" : "#1F2737",
      caption: intelDone
        ? "✓ components mapped"
        : active === "intel"
          ? "● gathering"
          : "next",
      captionClass: active === "intel" ? "text-cz-agent" : undefined,
    },
    {
      id: "audit",
      label: "Audit",
      bar: auditBar,
      caption:
        rejections > 0
          ? `${rejections} rejected${replans ? " → re-plan" : ""}`
          : auditStarted
            ? "✓ claims checked"
            : "next",
      captionClass: rejections > 0 ? "text-cz-rose" : undefined,
    },
    {
      id: "investigate",
      label: "Investigate",
      bar: invClaims > 0 ? "#3DDC97" : "#1F2737",
      caption: invClaims > 0 ? `✓ ${invClaims} exposure claims` : "pending",
    },
    {
      id: "verify",
      label: "Verify",
      bar: verifierActive
        ? "linear-gradient(90deg, #7AA2FF 55%, #1F2737 55%)"
        : events.some((e) => e.agent === "verifier")
          ? "#3DDC97"
          : "#1F2737",
      caption: verifierActive
        ? "● in progress"
        : events.some((e) => e.agent === "verifier")
          ? "✓ fix checked"
          : "next",
      captionClass: verifierActive ? "text-cz-agent" : undefined,
      active: verifierActive,
    },
    {
      id: "report",
      label: "Report",
      bar: draftsDone ? "#3DDC97" : reportingStarted ? "#7AA2FF" : "#1F2737",
      caption: draftsDone ? "✓ drafts ready" : reportingStarted ? "● drafting" : "next",
      captionClass: draftsDone
        ? undefined
        : reportingStarted
          ? "text-cz-muted"
          : "text-[#6B7891]",
    },
  ];
}

export function deriveNowCaption(
  events: ChainEvent[],
  claims: ClaimView[],
): string {
  const active = deriveActiveChainAgent(events);
  const orb = active ? chainAgentToOrb(active) : null;
  const label = orb ?? active ?? "Run";
  if (active === "verifier") {
    const rem = claims.find((c) => c.type === "REMEDIATION" && c.status !== "rejected");
    if (rem) {
      return `${capitalize(label)} is checking remediation for ${rem.releaseId ?? "release"}.`;
    }
  }
  if (active) {
    return `${capitalize(String(label))} is working on the investigation.`;
  }
  const last = events[events.length - 1];
  if (last?.kind === "clock.started") {
    return "CRA reporting clock is running.";
  }
  return "Waiting for the next step.";
}

function capitalize(s: string) {
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function buildPortfolioTiles(
  matrix: MatrixCellView[],
  decisions: DecisionView[],
  evidence: ApiEventsPayload["evidence"],
): PortfolioTileView[] {
  const decisionByRelease = new Map(decisions.map((d) => [d.releaseId, d]));
  return matrix.map((cell) => {
    const d = decisionByRelease.get(cell.releaseId);
    const status: PortfolioTileView["status"] =
      d?.decision === "REPORTABLE_CANDIDATE"
        ? "REPORTABLE"
        : d?.decision === "NOT_REPORTABLE_CONTESTED"
          ? "CONTESTED"
          : "CLEAR";
    const product = cell.releaseId.split("@")[0]?.replace("nw-", "") ?? "";
    const ver = cell.releaseId.split("@")[1] ?? cell.releaseId;
    const title = `${product.charAt(0).toUpperCase()}${product.slice(1)} ${ver}`;
    const fleet = fleetUnitsForReleases(evidence, [cell.releaseId]);
    const chips: PortfolioTileView["chips"] = [];
    const vexChip = humanVexChip(cell.vex, cell.rationale, status);
    if (vexChip) chips.push(vexChip);
    if (cell.severeIncidentFlag) chips.push({ label: "incident", tone: "sim" });
    if (d?.decision === "NOT_REPORTABLE_CONTESTED") {
      chips.push({ label: "contested" });
    }

    let borderClass = "border-[#1F2737]";
    let subtitle = cell.decision?.replace(/_/g, " ").toLowerCase() ?? "pending";
    if (status === "REPORTABLE") {
      borderClass =
        "border-[rgba(255,122,69,.6)] bg-[rgba(255,122,69,.08)] shadow-[0_0_30px_-10px_rgba(255,122,69,.6)]";
      subtitle = fleet > 0 ? `${fleet.toLocaleString()} devices` : subtitle;
    } else if (status === "CONTESTED") {
      borderClass = "border-[rgba(245,184,74,.5)]";
    } else if (cell.vex === "fixed") {
      subtitle = "fixed";
    } else if (cell.vex === "not_affected") {
      subtitle = "no exposure path";
    }

    return {
      releaseId: cell.releaseId,
      title,
      status,
      subtitle,
      chips,
      borderClass,
    };
  });
}

export function buildKeyMoments(payload: ApiEventsPayload): KeyMomentView[] {
  const moments: KeyMomentView[] = [];
  const exposure = payload.claims.find(
    (c) => c.agent === "investigator" && c.type === "EXPOSURE",
  );
  if (exposure) {
    moments.push({
      id: "exposure",
      title: "First exposure claim",
      body: exposure.statement.slice(0, 160),
      tone: "blue",
      evidenceIds: exposure.evidenceIds,
      claimId: exposure.id,
    });
  }

  const simClaim = payload.claims.find((c) => c.type === "PRODUCT_EXPLOITATION");
  const simEv = payload.evidence.find(
    (e) => e.simulated && (e.kind === "INCIDENT" || e.kind === "FLEET"),
  );
  if (simClaim || simEv) {
    moments.push({
      id: "simulated",
      title: "SIMULATED incident signal",
      body: simClaim?.statement ?? simEv?.excerpt.slice(0, 120) ?? "Synthetic incident data injected.",
      tone: "simulated",
      evidenceIds: simClaim?.evidenceIds ?? (simEv ? [simEv.id] : []),
      claimId: simClaim?.id,
    });
  }

  const rejected = payload.events.find(
    (e) =>
      e.kind === "audit.verdict" &&
      (e.payload.verdict === "rejected" ||
        e.payload.verdict === "needs_more_evidence"),
  );
  if (rejected) {
    const claimId = String(rejected.payload.targetId ?? "");
    const claim = payload.claims.find((c) => c.id === claimId);
    moments.push({
      id: "rejection",
      title: "Auditor rejected a claim",
      body: String(rejected.payload.reason ?? "Evidence gap — sent back for follow-up."),
      tone: "rejected",
      evidenceIds: claim?.evidenceIds ?? [],
      claimId,
      evidenceLinkLabel: "Why →",
    });
  }

  const clock = payload.events.find((e) => e.kind === "clock.started");
  if (clock || payload.run.clocks) {
    moments.push({
      id: "clock",
      title: "24-hour clock started",
      body: "CRA early-warning timeline began for a reportable release.",
      tone: "clock",
      evidenceIds: [],
    });
  }

  return moments.slice(0, 4);
}

export function sentenceReportSection(
  claimIds: string[],
  claims: ClaimView[],
): ReportSentenceSection {
  if (claimIds.length === 0) return "impact";
  const types = new Set(
    claimIds
      .map((id) => claims.find((c) => c.id === id)?.type)
      .filter(Boolean) as string[],
  );
  if (
    types.has("KNOWN_EXPLOITED") ||
    types.has("PRODUCT_EXPLOITATION")
  ) {
    return "exploitation";
  }
  if (types.has("EXPOSURE") || types.has("COMPONENT_PRESENT")) {
    return "finding";
  }
  return "impact";
}

export function releaseShortLabel(releaseId: string): string {
  const [product, ver] = releaseId.split("@");
  const name = product?.replace(/^nw-/, "") ?? releaseId;
  const titled = name.charAt(0).toUpperCase() + name.slice(1);
  return ver ? `${titled} ${ver}` : titled;
}

export function countVerifiedClaims(claims: ClaimView[]): number {
  return claims.filter((c) => c.status === "accepted").length;
}

export function stageAgentIds(): AgentOrbId[] {
  return STAGE_AGENTS;
}

function humanVexChip(
  vex: VexStatus | null,
  rationale: string | null,
  status: PortfolioTileView["status"],
): PortfolioTileView["chips"][number] | null {
  if (!vex) return null;
  const rat = (rationale ?? "").toLowerCase();
  if (vex === "affected") {
    return {
      label: "affected",
      tone: status === "REPORTABLE" ? "hot" : "default",
    };
  }
  if (vex === "fixed") {
    return { label: "fixed" };
  }
  if (vex === "not_affected") {
    const label =
      rat.includes("not present") || rat.includes("component")
        ? "not affected · component not present"
        : "not affected · mitigated in build";
    return { label };
  }
  return { label: "under investigation" };
}