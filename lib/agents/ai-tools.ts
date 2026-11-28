import { tool, type ToolSet } from "ai";
import { z } from "zod";

import type { ToolRegistry } from "@/lib/tools/registry";
import type { ToolName } from "@/lib/tools/types";

import type { AgentId, EventDraft } from "./types";

export function buildAiToolSet(
  registry: Partial<ToolRegistry>,
  names: ToolName[],
  emit: (e: EventDraft) => void,
  agentId: AgentId,
  cve: string,
): ToolSet {
  const out: ToolSet = {};

  const trace = async <T>(
    toolName: string,
    args: unknown,
    run: () => Promise<T>,
  ): Promise<T> => {
    const started = Date.now();
    emit({
      kind: "tool.called",
      agent: agentId,
      payload: { tool: toolName, args },
    });
    const result = await run();
    emit({
      kind: "tool.result",
      agent: agentId,
      payload: {
        tool: toolName,
        ok:
          typeof result === "object" &&
          result !== null &&
          "ok" in result
            ? Boolean((result as { ok: boolean }).ok)
            : true,
        durationMs: Date.now() - started,
      },
    });
    return result;
  };

  if (names.includes("sbom.components") && registry["sbom.components"]) {
    const fn = registry["sbom.components"];
    out.sbom_components = tool({
      description: "List SBOM components for a release",
      inputSchema: z.object({ releaseId: z.string() }),
      execute: async ({ releaseId }) =>
        trace("sbom.components", { releaseId }, () => fn(releaseId, cve)),
    });
  }

  if (names.includes("osv.query") && registry["osv.query"]) {
    const fn = registry["osv.query"];
    out.osv_query = tool({
      description: "Batch OSV query for purls",
      inputSchema: z.object({ purls: z.array(z.string()).max(100) }),
      execute: async ({ purls }) =>
        trace("osv.query", { purls }, () => fn(purls, cve)),
    });
  }

  if (names.includes("osv.vuln") && registry["osv.vuln"]) {
    const fn = registry["osv.vuln"];
    out.osv_vuln = tool({
      description: "Fetch one OSV advisory by id",
      inputSchema: z.object({ id: z.string() }),
      execute: async ({ id }) => trace("osv.vuln", { id }, () => fn(id, cve)),
    });
  }

  if (names.includes("kev.lookup") && registry["kev.lookup"]) {
    const fn = registry["kev.lookup"];
    out.kev_lookup = tool({
      description: "Look up CISA KEV for the run CVE",
      inputSchema: z.object({}),
      execute: async () => trace("kev.lookup", {}, () => fn(cve)),
    });
  }

  if (names.includes("euvd.lookup") && registry["euvd.lookup"]) {
    const fn = registry["euvd.lookup"];
    out.euvd_lookup = tool({
      description: "Look up ENISA EUVD for the run CVE",
      inputSchema: z.object({}),
      execute: async () => trace("euvd.lookup", {}, () => fn(cve)),
    });
  }

  if (names.includes("epss.score") && registry["epss.score"]) {
    const fn = registry["epss.score"];
    out.epss_score = tool({
      description: "Fetch EPSS score for the run CVE",
      inputSchema: z.object({}),
      execute: async () => trace("epss.score", {}, () => fn(cve)),
    });
  }

  if (names.includes("fleet.count") && registry["fleet.count"]) {
    const fn = registry["fleet.count"];
    out.fleet_count = tool({
      description: "Fleet unit counts for a release",
      inputSchema: z.object({ releaseId: z.string() }),
      execute: async ({ releaseId }) =>
        trace("fleet.count", { releaseId }, () => fn(releaseId, cve)),
    });
  }

  if (names.includes("incidents.list") && registry["incidents.list"]) {
    const fn = registry["incidents.list"];
    out.incidents_list = tool({
      description: "List injected incidents for a release",
      inputSchema: z.object({ releaseId: z.string() }),
      execute: async ({ releaseId }) =>
        trace("incidents.list", { releaseId }, () => fn(releaseId, cve)),
    });
  }

  if (names.includes("code.list") && registry["code.list"]) {
    const fn = registry["code.list"];
    out.code_list = tool({
      description: "List files in release source tree",
      inputSchema: z.object({ releaseId: z.string() }),
      execute: async ({ releaseId }) =>
        trace("code.list", { releaseId }, () => fn(releaseId)),
    });
  }

  if (names.includes("code.search") && registry["code.search"]) {
    const fn = registry["code.search"];
    out.code_search = tool({
      description: "Search release source for a pattern",
      inputSchema: z.object({
        releaseId: z.string(),
        pattern: z.string().max(200),
      }),
      execute: async ({ releaseId, pattern }) =>
        trace("code.search", { releaseId, pattern }, () =>
          fn(releaseId, pattern),
        ),
    });
  }

  if (names.includes("code.read") && registry["code.read"]) {
    const fn = registry["code.read"];
    out.code_read = tool({
      description: "Read lines from a release source file",
      inputSchema: z.object({
        releaseId: z.string(),
        path: z.string(),
        fromLine: z.number().int().min(1),
        toLine: z.number().int().min(1),
      }),
      execute: async ({ releaseId, path, fromLine, toLine }) =>
        trace("code.read", { releaseId, path, fromLine, toLine }, () =>
          fn(releaseId, path, fromLine, toLine, cve),
        ),
    });
  }

  return out;
}