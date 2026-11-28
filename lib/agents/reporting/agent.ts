import { toolsFor } from "@/lib/tools/registry";

import {
  ReportingOutputBaseSchema,
  ReportingOutputSchema,
  type ReportingOutput,
} from "../schemas";
import { structuredAgentCall } from "../structured-call";
import type { ReportingInput } from "../inputs";
import type { Agent, AgentContext, AgentResult } from "../types";

function buildPrompt(input: ReportingInput): string {
  const reportRule = input.hasReportableRelease
    ? "Draft up to 3 reports: early_warning, notification, user_advisory."
    : "Draft only user_advisory (no early_warning or notification).";

  return `CVE: ${input.cve}
${reportRule}

Accepted claims:
<data>${input.acceptedClaimsBlock}</data>

Decisions:
<data>${input.decisionsBlock}</data>

CRA clocks / deadlines:
<data>${input.clocksBlock}</data>

Fleet by country (may include SIMULATED fleet evidence):
<data>${input.fleetBlock}</data>

Every sentence must cite ≥1 accepted claim id in claimIds. Use word SIMULATED when stating simulated fleet facts. Mention affected releases, units by country, deadlines, and mitigation (upgrade to fixed version).`;
}

export const reportingAgent: Agent<ReportingInput, ReportingOutput> = {
  id: "reporting",
  model: "reason",
  allowedTools: toolsFor("reporting"),
  async run(
    ctx: AgentContext<ReportingInput>,
  ): Promise<AgentResult<ReportingOutput>> {
    ctx.emit({
      kind: "agent.started",
      agent: "reporting",
      payload: { cve: ctx.input.cve },
    });
    const { output, usage } = await structuredAgentCall(
      ctx,
      "reporting",
      "reason",
      buildPrompt(ctx.input),
      ReportingOutputBaseSchema,
      ReportingOutputSchema,
    );
    return { output, usage };
  },
};