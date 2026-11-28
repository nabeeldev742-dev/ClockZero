import type { StructuredTransport } from "@/lib/infra/llm-structured";
import type { ToolLoopTransport } from "@/lib/agents/tool-loop";
import type { AgentContext } from "@/lib/agents/types";

export const noopEmit = () => {};

export const stubToolLoop: ToolLoopTransport = async () => ({
  text: "Tool loop finished. exposure and OSV checks complete.",
  steps: [{ toolCalls: [{ toolName: "stub", input: {} }] }],
  inputTokens: 12,
  outputTokens: 18,
});

export function testCtx<I>(
  input: I,
  structuredTransport: StructuredTransport,
  toolLoopTransport: ToolLoopTransport = stubToolLoop,
): AgentContext<I> {
  return {
    runId: "00000000-0000-4000-8000-000000000001",
    input,
    tools: {},
    emit: noopEmit,
    budget: { maxCalls: 20, maxTokens: 200_000 },
    structuredTransport,
    toolLoopTransport,
  };
}