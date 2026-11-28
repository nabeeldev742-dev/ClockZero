import type { AgentId } from "@/lib/shared/schemas";

import { codeList, codeRead, codeSearch } from "./code";
import type { ToolDeps } from "./deps";
import { epssScore } from "./epss";
import { euvdLookup } from "./euvd";
import { fleetCount } from "./fleet";
import { incidentsList } from "./incidents";
import { kevLookup } from "./kev";
import { osvQuery, osvVuln } from "./osv";
import { sbomComponents } from "./sbom";
import type { ToolName } from "./types";

export type ToolRegistry = {
  "sbom.components": (
    releaseId: string,
    cve: string,
  ) => ReturnType<typeof sbomComponents>;
  "fleet.count": (releaseId: string, cve: string) => ReturnType<typeof fleetCount>;
  "osv.query": (purls: string[], cve: string) => ReturnType<typeof osvQuery>;
  "osv.vuln": (id: string, cve: string) => ReturnType<typeof osvVuln>;
  "kev.lookup": (cve: string) => ReturnType<typeof kevLookup>;
  "euvd.lookup": (cve: string) => ReturnType<typeof euvdLookup>;
  "epss.score": (cve: string) => ReturnType<typeof epssScore>;
  "code.list": (releaseId: string) => ReturnType<typeof codeList>;
  "code.search": (
    releaseId: string,
    pattern: string,
  ) => ReturnType<typeof codeSearch>;
  "code.read": (
    releaseId: string,
    path: string,
    from: number,
    to: number,
    cve: string,
  ) => ReturnType<typeof codeRead>;
  "incidents.list": (
    releaseId: string,
    cve: string,
  ) => ReturnType<typeof incidentsList>;
};

const AGENT_TOOLS: Record<AgentId, ToolName[]> = {
  coordinator: [],
  intel: [
    "sbom.components",
    "osv.query",
    "kev.lookup",
    "euvd.lookup",
    "epss.score",
    "fleet.count",
    "incidents.list",
  ],
  investigator: ["code.list", "code.search", "code.read"],
  verifier: ["osv.query", "osv.vuln"],
  reporting: [],
  auditor: [],
  engine: [],
};

export function buildToolRegistry(deps: ToolDeps): ToolRegistry {
  return {
    "sbom.components": (releaseId, cve) => sbomComponents(deps, releaseId, cve),
    "fleet.count": (releaseId, cve) => fleetCount(deps, releaseId, cve),
    "osv.query": (purls, cve) => osvQuery(deps, purls, cve),
    "osv.vuln": (id, cve) => osvVuln(deps, id, cve),
    "kev.lookup": (cve) => kevLookup(deps, cve),
    "euvd.lookup": (cve) => euvdLookup(deps, cve),
    "epss.score": (cve) => epssScore(deps, cve),
    "code.list": async (releaseId) => codeList(deps, releaseId),
    "code.search": async (releaseId, pattern) => codeSearch(deps, releaseId, pattern),
    "code.read": (releaseId, path, from, to, cve) =>
      codeRead(deps, releaseId, path, from, to, cve),
    "incidents.list": (releaseId, cve) => incidentsList(deps, releaseId, cve),
  };
}

export function toolsFor(agentId: AgentId): ToolName[] {
  return [...(AGENT_TOOLS[agentId] ?? [])];
}

export function pickTools(
  registry: ToolRegistry,
  agentId: AgentId,
): Partial<ToolRegistry> {
  const names = toolsFor(agentId);
  const out: Partial<ToolRegistry> = {};
  for (const name of names) {
    (out as Record<string, unknown>)[name] = registry[name];
  }
  return out;
}