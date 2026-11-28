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
import { runToolLoop } from "../tool-loop";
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

If evidence is insufficient, use vex \`under_investigation\`.`;
}

const UNDER_INVESTIGATION_FALLBACK: InvestigatorOutput = {
  claim: {
    type: "EXPOSURE",
    releaseId: "placeholder",
    cve: "CVE-0000-0000",
    statement:
      "Investigation hit step limit before a confident exposure verdict.",
    vex: "under_investigation",
    evidenceIds: ["EV-UNKNOWN"],
    counterEvidenceIds: [],
    openQuestions: ["Complete code review for vulnerable execution path."],
    confidence: "low",
  },
};

export const investigatorAgent: Agent<InvestigatorInput, InvestigatorOutput> =
  {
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

      const hitLimit =
        loop.steps.length >= 8 &&
        !loop.text.toLowerCase().includes("exposure");

      if (hitLimit && !ctx.structuredTransport) {
        const fb: InvestigatorOutput = {
          claim: {
            ...UNDER_INVESTIGATION_FALLBACK.claim,
            releaseId: ctx.input.releaseId,
            cve: ctx.input.cve,
            evidenceIds: ["EV-0001"],
          },
        };
        return { output: fb, usage: loop.usage };
      }

      const structured = await structuredAgentCall(
        ctx,
        "investigator",
        "reason",
        buildFinalPrompt(ctx.input, loop.text),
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