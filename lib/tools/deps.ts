import type { NeonDatabase } from "drizzle-orm/neon-serverless";

import type { IntelCacheStore } from "@/lib/infra/cache";
import { getIntelCache } from "@/lib/infra/cache";
import { getDb } from "@/lib/infra/db/client";

import { createMemoryEvidenceSink } from "./memory-sink";
import type { EvidenceSink } from "./types";

export type InjectedIncident = {
  id: string;
  simulated: boolean;
  releaseId: string;
  summary: string;
  reportedAt: string;
};

export type ToolDeps = {
  db: NeonDatabase;
  cache: IntelCacheStore;
  sink: EvidenceSink;
  offline: boolean;
  incidentsByRun: Map<string, InjectedIncident[]>;
  orgId: string;
  runId?: string;
};

const DEFAULT_ORG = "nordwerk";

export function createToolDeps(partial?: Partial<ToolDeps>): ToolDeps {
  const db =
    partial?.db ??
    (process.env.DATABASE_URL ? getDb() : (undefined as unknown as NeonDatabase));
  return {
    db,
    cache: partial?.cache ?? getIntelCache(),
    sink: partial?.sink ?? createMemoryEvidenceSink(),
    offline: partial?.offline ?? false,
    incidentsByRun: partial?.incidentsByRun ?? new Map(),
    orgId: partial?.orgId ?? DEFAULT_ORG,
    runId: partial?.runId,
  };
}