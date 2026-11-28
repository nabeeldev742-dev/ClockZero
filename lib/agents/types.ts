import type { ToolRegistry } from "@/lib/tools/registry";
import type { ToolName } from "@/lib/tools/types";
import type { EventKind } from "@/lib/shared/events";
import type { AgentId as SharedAgentId } from "@/lib/shared/schemas";

import type { LanguageModel } from "ai";

import type { ModelSlot } from "@/lib/infra/llm-core";
import type { StructuredTransport } from "@/lib/infra/llm-structured";
import type { ToolLoopTransport } from "@/lib/agents/tool-loop";

export type AgentId = Exclude<SharedAgentId, "engine">;

export type EventDraft = {
  kind: EventKind;
  agent: AgentId;
  payload: Record<string, unknown>;
};

export interface AgentContext<I> {
  runId: string;
  input: I;
  tools: Partial<ToolRegistry>;
  emit: (event: EventDraft) => void;
  budget: { maxCalls: number; maxTokens: number };
  /** Live models (engine sets from lib/infra/llm). */
  models?: Record<ModelSlot, LanguageModel>;
  /** Injected in tests — no real LLM calls. */
  structuredTransport?: StructuredTransport;
  /** Injected in tests for tool-using agents. */
  toolLoopTransport?: ToolLoopTransport;
}

export type AgentResult<O> = {
  output: O;
  usage: { tokensIn: number; tokensOut: number; usd: number };
};

export interface Agent<I, O> {
  id: AgentId;
  model: "reason" | "fast";
  allowedTools: ToolName[];
  run(ctx: AgentContext<I>): Promise<AgentResult<O>>;
}

export function mergeUsage(
  parts: { tokensIn: number; tokensOut: number; usd: number }[],
): { tokensIn: number; tokensOut: number; usd: number } {
  return parts.reduce(
    (acc, u) => ({
      tokensIn: acc.tokensIn + u.tokensIn,
      tokensOut: acc.tokensOut + u.tokensOut,
      usd: acc.usd + u.usd,
    }),
    { tokensIn: 0, tokensOut: 0, usd: 0 },
  );
}