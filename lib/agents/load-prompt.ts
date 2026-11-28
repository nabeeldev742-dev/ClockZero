import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { AgentId } from "@/lib/shared/schemas";

const ROOT = join(process.cwd(), "lib", "agents");

export function loadAgentPrompt(agentId: Exclude<AgentId, "engine">): string {
  const shared = readFileSync(join(ROOT, "_shared-rules.md"), "utf8");
  const body = readFileSync(join(ROOT, agentId, "prompt.md"), "utf8");
  return `${shared.trim()}\n\n${body.trim()}`;
}