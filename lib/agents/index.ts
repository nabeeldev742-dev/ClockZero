import { auditorAgent } from "./auditor/agent";
import { coordinatorAgent } from "./coordinator/agent";
import { intelAgent } from "./intel/agent";
import { investigatorAgent } from "./investigator/agent";
import { reportingAgent } from "./reporting/agent";
import { verifierAgent } from "./verifier/agent";
import type { Agent } from "./types";

export const AGENTS = {
  coordinator: coordinatorAgent,
  intel: intelAgent,
  investigator: investigatorAgent,
  verifier: verifierAgent,
  reporting: reportingAgent,
  auditor: auditorAgent,
} as const satisfies Record<string, Agent<unknown, unknown>>;

export type { Agent, AgentContext, AgentResult, EventDraft } from "./types";
export { loadAgentPrompt } from "./load-prompt";
export { callStructured, StructuredOutputError } from "@/lib/infra/llm-structured";