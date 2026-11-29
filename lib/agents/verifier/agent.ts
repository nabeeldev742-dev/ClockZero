import { toolsFor } from "@/lib/tools/registry";

import { buildAiToolSet } from "../ai-tools";
import {
  VerifierOutputBaseSchema,
  VerifierOutputSchema,
  type VerifierOutput,
} from "../schemas";
import { structuredAgentCall } from "../structured-call";
import type { VerifierInput } from "../inputs";
import { mergeUsage, type Agent, AgentContext, AgentResult } from "../types";
import { formatEvidenceLedger, runToolLoop } from "../tool-loop";
import { loadAgentPrompt } from "../load-prompt";

function buildLoopPrompt(input: VerifierInput): string {
  return `Remediation verification for ${input.releaseId}, CVE ${input.cve}.
Affected component purl: ${input.componentPurl}

Context:
<data>${input.contextNotes}</data>

Use osv.vuln on the alert advisory and osv.query on the proposed fixed purl(s). Prefer the **newest** version in the advisory fixed range for the target purl.`;
}

function buildFinalPrompt(input: VerifierInput, notes: string): string {
  return `Release ${input.releaseId}, CVE ${input.cve}.

Verification notes:
<data>${notes}</data>

Output REMEDIATION claim, targetPurl, changeSummary, verification (V1_advisory_rescan pass/fail for alert CVE only; V2–V4 not_verified), openQuestions.

V1 = pass when target purl no longer matches the **alert CVE** in OSV. Other CVEs on the same version go in openQuestions only — they must not fail V1.`;
}

export const verifierAgent: Agent<VerifierInput, VerifierOutput> = {
  id: "verifier",
  model: "fast",
  allowedTools: toolsFor("verifier"),
  async run(ctx: AgentContext<VerifierInput>): Promise<AgentResult<VerifierOutput>> {
    ctx.emit({
      kind: "agent.started",
      agent: "verifier",
      payload: {
        cve: ctx.input.cve,
        releaseId: ctx.input.releaseId,
      },
    });

    const tools = buildAiToolSet(
      ctx.tools,
      verifierAgent.allowedTools,
      ctx.emit,
      "verifier",
      ctx.input.cve,
    );

    const loop = await runToolLoop({
      agentId: "verifier",
      model: ctx.models?.fast,
      modelSlot: "fast",
      tools,
      system: loadAgentPrompt("verifier"),
      prompt: buildLoopPrompt(ctx.input),
      maxSteps: 6,
      transport: ctx.toolLoopTransport,
    });

    const structured = await structuredAgentCall(
      ctx,
      "verifier",
      "fast",
      `${buildFinalPrompt(ctx.input, loop.text)}\n\n${formatEvidenceLedger(loop.ledger)}`,
      VerifierOutputBaseSchema,
      VerifierOutputSchema,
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