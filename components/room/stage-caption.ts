import type { AgentOrbId, AgentOrbState } from "@/lib/shared/agent-ui";

const LABELS: Record<string, string> = {
  coordinator: "Coordinator",
  intel: "Intel",
  investigator: "Investigator",
  auditor: "Auditor",
  verifier: "Verifier",
  reporting: "Reporting",
  law: "Engine",
  human: "Human",
};

const STAGE_ORDER: AgentOrbId[] = [
  "coordinator",
  "intel",
  "investigator",
  "auditor",
  "verifier",
  "reporting",
  "law",
  "human",
];

/** Caption under the agent stage — names the orb in the working state. */
export function captionFromOrbStates(
  states: Record<AgentOrbId, AgentOrbState>,
  fallback: string,
): string {
  for (const id of STAGE_ORDER) {
    if (id === "human" && states[id] === "working") {
      return "Drafts ready — waiting for a human to approve. Nothing is filed until a person signs.";
    }
    if (states[id] === "working") {
      const name = LABELS[id] ?? id;
      return `${name} is working on the investigation.`;
    }
  }
  return fallback;
}