import type { ChainEvent } from "@/lib/shared/events";

import type { ScenarioConfig } from "./scenario-types";
import type {
  AuditVerdict,
  ClaimDraft,
  Decision,
  PlanStep,
  ReportDraft,
} from "@/lib/shared/schemas";

export type RunMode = "live" | "replay";

export type RunStatus =
  | "created"
  | "investigating"
  | "deciding"
  | "drafting"
  | "awaiting_approval"
  | "completed"
  | "failed"
  | "paused_budget";

export type StoredPlanStep = PlanStep & {
  id: string;
  status: "pending" | "done" | "skipped";
  /** Failed attempts; after MAX_STEP_FAILURES the step is skipped instead of retried forever. */
  failures?: number;
};

export type ClaimRow = ClaimDraft & {
  id: string;
  agent: string;
  status: "proposed" | "accepted" | "rejected" | "superseded";
  supersededBy?: string | null;
};

export type EvidenceRow = {
  id: string;
  kind: string;
  subject: Record<string, unknown>;
  source: Record<string, unknown>;
  excerpt: string;
  location?: Record<string, unknown> | null;
  sha256?: string | null;
  reliability: string;
  simulated: boolean;
  fallbackUsed: boolean;
};

export type VerdictRow = AuditVerdict;

export type DecisionRow = {
  releaseId: string;
  decision: Decision;
  ruleRow: number;
  rationale: string;
  severeIncidentFlag: boolean;
};

export type ReportRow = {
  id: string;
  kind: ReportDraft["kind"];
  sentences: ReportDraft["sentences"];
  bodyMd: string;
  status: "draft" | "approved";
  approvedBy?: string | null;
  approvedAt?: string | null;
};

export type RunRow = {
  id: string;
  orgId: string;
  scenario: string;
  cve: string;
  config: ScenarioConfig | null;
  mode: RunMode;
  status: RunStatus;
  awarenessAt: string | null;
  fixAvailableAt: string | null;
  plan: StoredPlanStep[] | null;
  triggers: string[];
  replanCounts: Record<string, number>;
  stepCount: number;
  spendUsd: number;
  lockUntil: string | null;
  investigatorDone: Record<string, boolean>;
  createdAt?: string | null;
};

export type RunSnapshot = {
  run: RunRow;
  events: ChainEvent[];
  evidence: EvidenceRow[];
  claims: ClaimRow[];
  verdicts: VerdictRow[];
  decisions: DecisionRow[];
  reports: ReportRow[];
};

export type StepResult =
  | {
      ok: true;
      busy: false;
      events: ChainEvent[];
      run: RunRow;
    }
  | { ok: true; busy: true; events: ChainEvent[]; run: RunRow }
  | { ok: false; code: string; message: string };

export type PersistStepPayload = {
  runId: string;
  runPatch: Partial<RunRow>;
  newEvidence: EvidenceRow[];
  newClaims: ClaimRow[];
  claimPatches: {
    id: string;
    status: ClaimRow["status"];
    supersededBy?: string;
  }[];
  newVerdicts: VerdictRow[];
  newDecisions: DecisionRow[];
  newReports: ReportRow[];
  newEvents: Omit<ChainEvent, "prevHash" | "hash">[];
};
