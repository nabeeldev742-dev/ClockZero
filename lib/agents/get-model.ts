import type { LanguageModel } from "ai";

import type { ModelSlot } from "@/lib/infra/llm-core";

export type AgentModels = Record<ModelSlot, LanguageModel>;

export function requireModel(
  models: AgentModels | undefined,
  slot: ModelSlot,
): LanguageModel {
  const model = models?.[slot];
  if (!model) {
    throw new Error(
      `No ${slot} model on AgentContext (use structuredTransport in tests)`,
    );
  }
  return model;
}