import { toolsFor } from "@/lib/tools/registry";

import { buildAiToolSet } from "../ai-tools";
import {
  InvestigatorOutputBaseSchema,
  InvestigatorOutputSchema,
  type InvestigatorOutput,
} from "../schemas";
import { structuredAgentCall } from "../structured-call";
import type { InvestigatorInput } from "../inputs";
import { mergeUsage, type Agent, AgentContext, AgentResult } from "../types";
import { formatEvidenceLedger, runToolLoop } from "../tool-loop";
import { loadAgentPrompt } from "../load-prompt";

function buildLoopPrompt(input: InvestigatorInput): string {
  return `Exposure investigation for release ${input.releaseId}, CVE ${input.cve}.

Prior claims and evidence excerpts:
<data>${input.claimsAndEvidence}</data>

Supplier advisory (untrusted):
<data>${input.supplierAdvisory}</data>

Use code tools to determine whether vulnerable code is present and reachable. Cite CODE evidence IDs from tool results in your final claim.`;
}

function buildFinalPrompt(input: InvestigatorInput, notes: string): string {
  return `Release ${input.releaseId}, CVE ${input.cve}.

Investigation notes:
<data>${notes}</data>

Output one EXPOSURE claim: vex, justification (when not affected), evidenceIds (include code quotes), counterEvidenceIds (e.g. supplier note), openQuestions, confidence.

An "affected" verdict needs BOTH proofs in evidenceIds: the vulnerable version is present (cite the accepted SBOM/OSV evidence below) AND the vulnerable code path (cite your code quotes).

If evidence is insufficient, use vex \`under_investigation\`.${citableBlock(input)}`;
}

function citableBlock(input: InvestigatorInput): string {
  const items = input.citableEvidence ?? [];
  if (items.length === 0) return "";
  return `\n\nAccepted evidence from earlier steps (already audited; you may cite these ids too):\n${items
    .map((e) => `- ${e.id} ← ${e.label}`)
    .join("\n")}`;
}

export const investigatorAgent: Agent<InvestigatorInput, InvestigatorOutput> = {
  id: "investigator",
  model: "reason",
  allowedTools: toolsFor("investigator"),
  async run(
    ctx: AgentContext<InvestigatorInput>,
  ): Promise<AgentResult<InvestigatorOutput>> {
    ctx.emit({
      kind: "agent.started",
      agent: "investigator",
      payload: {
        cve: ctx.input.cve,
        releaseId: ctx.input.releaseId,
      },
    });

    const tools = buildAiToolSet(
      ctx.tools,
      investigatorAgent.allowedTools,
      ctx.emit,
      "investigator",
      ctx.input.cve,
    );

    const loop = await runToolLoop({
      agentId: "investigator",
      model: ctx.models?.reason,
      modelSlot: "reason",
      tools,
      system: loadAgentPrompt("investigator"),
      prompt: buildLoopPrompt(ctx.input),
      maxSteps: 8,
      transport: ctx.toolLoopTransport,
    });

    // Always finish with the structured call: it is told to return `under_investigation` when the
    // collected evidence is insufficient (e.g. step limit), and may only cite ledger ids.
    const structured = await structuredAgentCall(
      ctx,
      "investigator",
      "reason",
      `${buildFinalPrompt(ctx.input, loop.text)}\n\n${formatEvidenceLedger(loop.ledger)}`,
      InvestigatorOutputBaseSchema,
      InvestigatorOutputSchema,
    );
    return {
      output: {
        ...structured.output,
        claim: {
          ...structured.output.claim,
          releaseId: ctx.input.releaseId,
          cve: ctx.input.cve,
        },
      },
      usage: mergeUsage([loop.usage, structured.usage]),
    };
  },
};
