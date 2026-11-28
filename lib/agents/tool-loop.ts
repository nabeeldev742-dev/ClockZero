import { generateText, isStepCount } from "ai";
import type { LanguageModel, ToolSet } from "ai";

import {
  MAX_OUTPUT_TOKENS,
  PRICE_PER_MTOK,
  type ModelSlot,
} from "@/lib/infra/llm-core";

export type ToolLoopTransport = (req: {
  agentId: string;
  promptHash: string;
}) => Promise<{
  text: string;
  steps: { toolCalls?: { toolName: string; input: unknown }[] }[];
  inputTokens: number;
  outputTokens: number;
}>;

export type RunToolLoopOptions = {
  agentId: string;
  model?: LanguageModel;
  modelSlot: ModelSlot;
  tools: ToolSet;
  system: string;
  prompt: string;
  maxSteps?: number;
  transport?: ToolLoopTransport;
  onStep?: (payload: {
    toolName: string;
    input: unknown;
    output: unknown;
  }) => void;
};

export async function runToolLoop(
  options: RunToolLoopOptions,
): Promise<{
  text: string;
  steps: { toolCalls?: { toolName: string; input: unknown }[] }[];
  usage: { tokensIn: number; tokensOut: number; usd: number };
}> {
  const maxSteps = options.maxSteps ?? 8;

  if (options.transport) {
    const res = await options.transport({
      agentId: options.agentId,
      promptHash: options.prompt.slice(0, 64),
    });
    const tokensIn = res.inputTokens;
    const tokensOut = res.outputTokens;
    const price = PRICE_PER_MTOK[options.modelSlot];
    return {
      text: res.text,
      steps: res.steps,
      usage: {
        tokensIn,
        tokensOut,
        usd:
          (tokensIn / 1_000_000) * price.input +
          (tokensOut / 1_000_000) * price.output,
      },
    };
  }

  if (!options.model) {
    throw new Error("runToolLoop requires transport or model");
  }
  const { text, steps, usage } = await generateText({
    model: options.model,
    tools: options.tools,
    system: options.system,
    prompt: options.prompt,
    temperature: 0,
    maxOutputTokens: MAX_OUTPUT_TOKENS[options.modelSlot],
    stopWhen: isStepCount(maxSteps),
  });

  for (const step of steps) {
    for (const call of step.toolCalls ?? []) {
      options.onStep?.({
        toolName: call.toolName,
        input: "input" in call ? call.input : undefined,
        output: "output" in call ? call.output : undefined,
      });
    }
  }

  const tokensIn = usage?.inputTokens ?? 0;
  const tokensOut = usage?.outputTokens ?? 0;
  const price = PRICE_PER_MTOK[options.modelSlot];
  return {
    text,
    steps,
    usage: {
      tokensIn,
      tokensOut,
      usd:
        (tokensIn / 1_000_000) * price.input +
        (tokensOut / 1_000_000) * price.output,
    },
  };
}