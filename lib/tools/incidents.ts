import type { ToolDeps } from "./deps";
import type { ToolResult } from "./types";

export async function incidentsList(
  deps: ToolDeps,
  releaseId: string,
  cve: string,
): Promise<ToolResult<InjectedIncidentView[]>> {
  const all = deps.incidentsByRun.get(deps.runId ?? "") ?? [];
  const data = all
    .filter((i) => i.releaseId === releaseId)
    .map((i) => ({
      id: i.id,
      simulated: i.simulated,
      releaseId: i.releaseId,
      summary: i.summary,
      reportedAt: i.reportedAt,
    }));

  const evidenceIds: string[] = [];
  for (const inc of data) {
    evidenceIds.push(
      deps.sink.add({
        kind: "INCIDENT",
        subject: { releaseId: inc.releaseId, cve },
        source: {
          name: "Injected incident",
          retrievedAt: new Date().toISOString(),
        },
        excerpt: JSON.stringify(inc),
        reliability: "S",
        simulated: true,
      }),
    );
  }

  return { ok: true, data, evidenceIds };
}

export type InjectedIncidentView = {
  id: string;
  simulated: boolean;
  releaseId: string;
  summary: string;
  reportedAt: string;
};