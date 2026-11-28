import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

import type { StructuredTransport } from "@/lib/infra/llm-structured";

export type RecordedLlmTurn = {
  text: string;
  inputTokens: number;
  outputTokens: number;
};

const ROOT = join(process.cwd(), "tests", "fixtures", "llm");

/** Load `(agentId)/(name).(initial|repair).json` for injectable recorded LLM responses. */
export function loadRecordedTransport(
  agentId: string,
  fixtureName: string,
): StructuredTransport {
  return async ({ phase }) => {
    const path = join(ROOT, agentId, `${fixtureName}.${phase}.json`);
    if (!existsSync(path)) {
      throw new Error(`Missing LLM fixture: ${path}`);
    }
    const raw = JSON.parse(readFileSync(path, "utf8")) as RecordedLlmTurn;
    return raw;
  };
}

/** In-memory transport for contract tests (no disk). */
export function createMapTransport(
  agentId: string,
  byPhase: Partial<Record<"initial" | "repair", RecordedLlmTurn>>,
): StructuredTransport {
  return async ({ phase }) => {
    const turn = byPhase[phase];
    if (!turn) {
      throw new Error(`No fixture for ${agentId} phase ${phase}`);
    }
    return turn;
  };
}