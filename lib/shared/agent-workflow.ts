import type { AgentOrbId, AgentOrbState } from "./agent-ui";
import type { ChainEvent } from "./events";
import type { ClaimView, VerdictView } from "./ui-types";

export const AGENT_WORKFLOW: Record<
  AgentOrbId,
  { name: string; step: string }
> = {
  coordinator: { name: "Coordinator", step: "Plans what to check" },
  intel: { name: "Intel", step: "Gathers the facts" },
  investigator: { name: "Investigator", step: "Reads the code" },
  verifier: { name: "Verifier", step: "Double-checks the fix" },
  auditor: { name: "Auditor", step: "Approves or rejects every claim" },
  reporting: { name: "Reporting", step: "Writes the reports" },
  law: { name: "The law", step: "Applies the decision table" },
  human: { name: "Human", step: "Approves before anything is sent" },
};

export const MAIN_STAGE_AGENTS: AgentOrbId[] = [
  "coordinator",
  "intel",
  "investigator",
  "verifier",
  "reporting",
  "auditor",
];

export function stateChipLabel(state: AgentOrbState): string {
  switch (state) {
    case "working":
      return "Working";
    case "done":
      return "Done";
    case "sent_back":
      return "Sent back";
    default:
      return "Waiting";
  }
}

export function toolCallPlainLabel(
  tool: string,
  args?: Record<string, unknown>,
): string {
  if (tool === "read_file" && args?.path) {
    const path = String(args.path);
    const file = path.split(/[/\\]/).pop() ?? path;
    return `Read file ${file}`;
  }
  if (tool === "grep_repo") return "Searched the repository";
  if (tool === "fetch_kev") return "Checked CISA exploited list";
  if (tool === "fetch_osv") return "Checked OSV vulnerability data";
  if (tool === "fetch_epss") return "Checked EPSS score";
  if (tool === "list_sbom") return "Listed dependencies";
  if (tool.startsWith("fetch_")) {
    return `Fetched ${tool.replace("fetch_", "").replace(/_/g, " ")}`;
  }
  return tool.replace(/_/g, " ");
}

export type AgentInsight = {
  agent: AgentOrbId;
  task: string;
  tools: string[];
  claims: {
    text: string;
    status: "verified" | "rejected" | "pending";
  }[];
  technicalIds: string[];
};

export function buildAgentInsight(
  agent: AgentOrbId,
  events: ChainEvent[],
  claims: ClaimView[],
  verdicts: VerdictView[],
): AgentInsight {
  const chainAgent = agent === "law" ? "engine" : agent;
  const tools: string[] = [];
  const toolSeen = new Set<string>();

  let task = AGENT_WORKFLOW[agent]?.step ?? "Contributes to the investigation";

  for (const ev of events) {
    if (ev.agent !== chainAgent && agent !== "auditor") continue;
    if (ev.kind === "agent.started") {
      const reason = (ev.payload as { reason?: string }).reason;
      if (reason) task = reason.slice(0, 240);
    }
    if (ev.kind === "tool.called") {
      const tool = String((ev.payload as { tool?: string }).tool ?? "");
      const args = (ev.payload as { args?: Record<string, unknown> }).args;
      const label = toolCallPlainLabel(tool, args);
      const key = `${tool}:${label}`;
      if (!toolSeen.has(key)) {
        toolSeen.add(key);
        tools.push(label);
      }
    }
  }

  const agentClaims =
    agent === "auditor"
      ? []
      : claims.filter(
          (c) => c.agent === chainAgent && c.status !== "superseded",
        );

  const claimLines = agentClaims.slice(0, 12).map((c) => {
    const v = verdicts.find((x) => x.targetId === c.id);
    let status: "verified" | "rejected" | "pending" = "pending";
    if (c.status === "accepted" || v?.verdict === "accepted") status = "verified";
    if (c.status === "rejected" || v?.verdict === "rejected") status = "rejected";
    return { text: c.statement, status };
  });

  const technicalIds = [
    ...new Set([
      ...agentClaims.map((c) => c.id),
      ...agentClaims.flatMap((c) => c.evidenceIds),
    ]),
  ].sort();

  if (agent === "auditor") {
    const reviewed = verdicts.map((v) => ({
      text: v.reason,
      status:
        v.verdict === "accepted"
          ? ("verified" as const)
          : v.verdict === "rejected"
            ? ("rejected" as const)
            : ("pending" as const),
    }));
    return {
      agent,
      task: "Reviews every claim against the evidence supplied.",
      tools: [],
      claims: reviewed.length > 0 ? reviewed : claimLines,
      technicalIds: [...verdicts.map((v) => v.targetId), ...technicalIds],
    };
  }

  return {
    agent,
    task,
    tools,
    claims: claimLines,
    technicalIds,
  };
}

export function latestSentBackReason(events: ChainEvent[]): string | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const ev = events[i]!;
    if (
      ev.kind === "audit.verdict" &&
      (ev.payload as { verdict?: string }).verdict === "rejected"
    ) {
      const reason = String(
        (ev.payload as { reason?: string }).reason ?? "claim not proven",
      );
      return reason.length > 80 ? `${reason.slice(0, 77)}…` : reason;
    }
  }
  return null;
}