import { toolsFor } from "@/lib/tools/registry";

import {
  AuditorOutputBaseSchema,
  AuditorOutputSchema,
  type AuditorOutput,
} from "../schemas";
import { structuredAgentCall } from "../structured-call";
import type { AuditorInput } from "../inputs";
import type { Agent, AgentContext, AgentResult } from "../types";

function buildPrompt(input: AuditorInput): string {
  const items = input.items
    .map((i) => `[${i.id}] ${i.text}`)
    .join("\n");
  return `Audit scope: ${input.scope}

Items to judge:
<data>${items}</data>

Cited evidence excerpts only (no agent reasoning):
<data>${input.evidenceExcerpts}</data>

Return one AuditVerdict per item (targetId = item id).

Rule (verbatim §11.2): KEV proves exploitation somewhere in the world, not exploitation of a particular release. Reject any claim or sentence whose **wording** says a specific release was exploited or is being exploited unless it cites E4 (incident) evidence, or says a release is exploitable unless it cites E3 (code) evidence.

A correctly worded, CVE-level KNOWN_EXPLOITED claim citing KEV must be **accepted**.

On reject or needs_more_evidence, set requiredEvidence to explain what would fix it.`;
}

export const auditorAgent: Agent<AuditorInput, AuditorOutput> = {
  id: "auditor",
  model: "reason",
  allowedTools: toolsFor("auditor"),
  async run(ctx: AgentContext<AuditorInput>): Promise<AgentResult<AuditorOutput>> {
    ctx.emit({
      kind: "agent.started",
      agent: "auditor",
      payload: { scope: ctx.input.scope, count: ctx.input.items.length },
    });
    const { output, usage } = await structuredAgentCall(
      ctx,
      "auditor",
      "reason",
      buildPrompt(ctx.input),
      AuditorOutputBaseSchema,
      AuditorOutputSchema,
    );
    return { output, usage };
  },
};