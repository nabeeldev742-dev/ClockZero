import type { ScenarioConfig } from "./scenario-types";
import type { RunSnapshot, PersistStepPayload, RunRow } from "./types";

export type CreateRunInput = {
  orgId: string;
  scenario: string;
  cve: string;
  mode: RunRow["mode"];
  config?: ScenarioConfig | null;
};

export interface RunRepository {
  createRun(input: CreateRunInput): Promise<RunRow>;
  findRecentRepoRun?(input: {
    repoKey: string;
    sha: string;
    cve: string;
    withinHours: number;
  }): Promise<RunRow | null>;
  getSnapshot(runId: string): Promise<RunSnapshot | null>;
  tryAcquireLock(runId: string, seconds: number): Promise<RunRow | "busy">;
  persistStep(payload: PersistStepPayload): Promise<RunSnapshot>;
  verifyEventChain(runId: string): Promise<{ ok: boolean; brokenAtSeq?: number }>;
  /** Sum spend across all runs (estimated). */
  sumEstimatedSpendUsd(): Promise<number>;
  allocateEvidenceId(runId: string): string;
  allocateClaimId(runId: string): string;
}