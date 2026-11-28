import type { RunRepository } from "./persist";
import type { RunMode } from "./types";
import { getScenario } from "./scenario";

export async function createInvestigationRun(
  repo: RunRepository,
  input: { orgId: string; scenario: string; mode: RunMode },
) {
  const scenario = getScenario(input.scenario);
  const run = await repo.createRun({
    orgId: input.orgId,
    scenario: scenario.id,
    cve: scenario.cve,
    mode: input.mode,
    config: null,
  });

  await repo.persistStep({
    runId: run.id,
    runPatch: { status: "created" },
    newEvidence: [],
    newClaims: [],
    claimPatches: [],
    newVerdicts: [],
    newDecisions: [],
    newReports: [],
    newEvents: [
      {
        seq: 1,
        at: new Date().toISOString(),
        agent: "engine",
        kind: "run.created",
        payload: { scenario: scenario.id, cve: scenario.cve, mode: input.mode },
      },
    ],
  });

  return run;
}