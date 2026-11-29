import { toolsFor } from "@/lib/tools/registry";

import { buildAiToolSet } from "../ai-tools";
import {
  IntelOutputBaseSchema,
  IntelOutputSchema,
  type IntelOutput,
} from "../schemas";
import { loadAgentPrompt } from "../load-prompt";
import { structuredAgentCall } from "../structured-call";
import type { IntelInput } from "../inputs";
import { mergeUsage, type Agent, AgentContext, AgentResult } from "../types";
import { formatEvidenceLedger, runToolLoop } from "../tool-loop";

function buildResearchPrompt(input: IntelInput): string {
  return `You are the Intel Analyst for CVE ${input.cve}.

Releases to cover: ${input.releaseIds.join(", ")}

Use tools to gather SBOM, OSV (batch purls; only treat \`matchesAlertCve: true\` rows as alert-CVE matches), KEV, EUVD (may be unavailable), EPSS (context only), fleet counts, and incidents per release.

When done, summarise findings in plain text: per release which components match the alert CVE, KEV/EUVD status, incidents, and EPSS. List evidence IDs returned by tools.`;
}

function buildStructuredPrompt(input: IntelInput, research: string): string {
  return `CVE: ${input.cve}
Releases: ${input.releaseIds.join(", ")}

Research notes (from tools):
<data>${research}</data>

Produce JSON claims and releaseSummaries.

Rules:
- \`COMPONENT_PRESENT\` **only** when an OSV query row has \`matchesAlertCve: true\` for that release's component; cite SBOM + osv.query evidence IDs from tool results.
- Exactly one CVE-level \`KNOWN_EXPLOITED\` (no releaseId) when KEV lists the CVE; cite KEV evidence. Add EUVD only if EUVD explicitly marks exploited (not when unavailable).
- \`PRODUCT_EXPLOITATION\` only for releases with injected incidents; cite INCIDENT evidence.
- EPSS is never sole evidence for exploitation.
- Per-release summary ≤ 300 chars; do not claim a specific release was exploited unless PRODUCT_EXPLOITATION with incident evidence.`;
}

export const intelAgent: Agent<IntelInput, IntelOutput> = {
  id: "intel",
  model: "fast",
  allowedTools: toolsFor("intel"),
  async run(ctx: AgentContext<IntelInput>): Promise<AgentResult<IntelOutput>> {
    ctx.emit({
      kind: "agent.started",
      agent: "intel",
      payload: { cve: ctx.input.cve, releases: ctx.input.releaseIds },
    });

    const tools = buildAiToolSet(
      ctx.tools,
      intelAgent.allowedTools,
      ctx.emit,
      "intel",
      ctx.input.cve,
    );

    const loop = await runToolLoop({
      agentId: "intel",
      model: ctx.models?.fast,
      modelSlot: "fast",
      tools,
      system: `${loadAgentPrompt("intel")}\n\n${buildResearchPrompt(ctx.input)}\n\nUse tools until you have enough evidence, then stop.`,
      prompt: `Begin intel pass for ${ctx.input.cve}.`,
      transport: ctx.toolLoopTransport,
    });

    // Live run 28 Nov: Haiku once answered without calling any tool. Facts without tool evidence are worthless
    // here, so fail the step (the engine retries it, bounded) instead of producing empty or invented claims.
    if (!ctx.toolLoopTransport && loop.ledger.length === 0) {
      throw new Error("Intel made no tool calls; retrying the step");
    }

    const structured = await structuredAgentCall(
      ctx,
      "intel",
      "fast",
      `${buildStructuredPrompt(ctx.input, loop.text)}\n\n${formatEvidenceLedger(loop.ledger)}`,
      IntelOutputBaseSchema,
      IntelOutputSchema,
    );

    return {
      output: structured.output,
      usage: mergeUsage([loop.usage, structured.usage]),
    };
  },
};
