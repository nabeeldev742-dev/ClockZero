import { callStructured } from "@/lib/infra/llm-structured";
import type { ModelSlot } from "@/lib/infra/llm-core";
import type { z } from "zod";

import { loadAgentPrompt } from "./load-prompt";
import { requireModel } from "./get-model";
import type { AgentContext, AgentId } from "./types";

export async function structuredAgentCall<T>(
  ctx: AgentContext<unknown>,
  agentId: AgentId,
  modelSlot: ModelSlot,
  userPrompt: string,
  unrefined: z.ZodType<T>,
  refined: z.ZodType<T>,
) {
  const system = loadAgentPrompt(agentId);
  return callStructured(unrefined, refined, {
    agentId,
    modelSlot,
    system,
    prompt: userPrompt,
    model: ctx.models ? requireModel(ctx.models, modelSlot) : undefined,
    transport: ctx.structuredTransport,
  });
}