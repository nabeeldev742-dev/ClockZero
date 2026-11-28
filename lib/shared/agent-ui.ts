export const AGENT_ORB_IDS = [
  "coordinator",
  "intel",
  "investigator",
  "auditor",
  "verifier",
  "reporting",
  "law",
  "human",
] as const;

export type AgentOrbId = (typeof AGENT_ORB_IDS)[number];

export type AgentOrbState = "waiting" | "working" | "done" | "sent_back";

export type AgentOrbSize = "mini" | "sm" | "md" | "lg";

export const ORB_SIZE_PX: Record<AgentOrbSize, number> = {
  mini: 52,
  sm: 64,
  md: 84,
  lg: 132,
};

/** Map chain agent ids to orb ids. */
export function chainAgentToOrb(agent: string): AgentOrbId | null {
  if (agent === "engine") return "law";
  if ((AGENT_ORB_IDS as readonly string[]).includes(agent)) {
    return agent as AgentOrbId;
  }
  return null;
}