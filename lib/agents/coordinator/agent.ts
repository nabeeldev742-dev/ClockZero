import { toolsFor } from "@/lib/tools/registry";

import {
  CoordinatorOutputBaseSchema,
  CoordinatorOutputSchema,
  type CoordinatorOutput,
} from "../schemas";
import { structuredAgentCall } from "../structured-call";
import type { CoordinatorInput } from "../inputs";
import type { Agent, AgentContext, AgentResult } from "../types";

function buildPrompt(input: CoordinatorInput): string {
  const triggers =
    input.triggers.length > 0
      ? input.triggers.map((t) => `- ${t}`).join("\n")
      : "(none — initial plan)";
  return `You are the Coordinator. Produce the next investigation plan.

CVE: ${input.cve}

Alert:
<data>${input.alertSummary}</data>

Portfolio:
<data>${input.portfolioSummary}</data>

Run state (claims, verdicts, open questions):
<data>${input.runStateSummary}</data>

Re-plan triggers (only adapt for these when non-empty):
<data>${triggers}</data>

Default plan shape (§12.3): intel(all releases) → auditor(intel) → engine VEX → investigator(E1+E2 releases) → auditor(exposure) → [re-plans] → verifier(affected) → auditor(remediation) → reporting → auditor(reports) → awaiting_approval.

If triggers mention a specific release or Auditor requiredEvidence, insert targeted steps with explicit releaseIds and task text.`;
}

export const coordinatorAgent: Agent<CoordinatorInput, CoordinatorOutput> = {
  id: "coordinator",
  model: "reason",
  allowedTools: toolsFor("coordinator"),
  async run(
    ctx: AgentContext<CoordinatorInput>,
  ): Promise<AgentResult<CoordinatorOutput>> {
    ctx.emit({
      kind: "agent.started",
      agent: "coordinator",
      payload: { cve: ctx.input.cve },
    });
    const { output, usage } = await structuredAgentCall(
      ctx,
      "coordinator",
      "reason",
      buildPrompt(ctx.input),
      CoordinatorOutputBaseSchema,
      CoordinatorOutputSchema,
    );
    return { output, usage };
  },
};