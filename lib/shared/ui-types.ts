import type { ChainEvent } from "./events";
import type { Decision, VexStatus } from "./schemas";

export type ApiRunSummary = {
  status: string;
  spendUsd: number;
  clocks: {
    awarenessAt: string;
    fixAvailableAt: string | null;
    deadlines: {
      earlyWarningDue: string;
      notificationDue: string;
      finalReportDue?: string;
    };
  } | null;
};

export type ApiEventsPayload = {
  events: ChainEvent[];
  run: ApiRunSummary;
  claims: ClaimView[];
  evidence: EvidenceView[];
  verdicts: VerdictView[];
  decisions: DecisionView[];
  reports: ReportView[];
  plan: PlanStepView[] | null;
  cve: string;
  scenario: string;
  mode: string;
  matrix: MatrixCellView[];
  repo?: {
    owner: string;
    repo: string;
    sha: string;
    permalinkBase: string;
  } | null;
};

export type ClaimView = {
  id: string;
  agent: string;
  type: string;
  cve: string;
  releaseId?: string;
  statement: string;
  vex?: VexStatus;
  justification?: string;
  evidenceIds: string[];
  counterEvidenceIds: string[];
  status: string;
  confidence: string;
};

export type EvidenceView = {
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

export type VerdictView = {
  targetId: string;
  verdict: string;
  reason: string;
  requiredEvidence?: string;
};

export type DecisionView = {
  releaseId: string;
  decision: Decision;
  ruleRow: number;
  rationale: string;
  severeIncidentFlag: boolean;
};

export type ReportView = {
  id: string;
  kind: "early_warning" | "notification" | "user_advisory";
  sentences: { id: string; text: string; claimIds: string[] }[];
  bodyMd: string;
  status: "draft" | "approved";
};

export type PlanStepView = {
  id: string;
  agent: string;
  releaseIds: string[];
  task: string;
  reason: string;
  status: string;
};

export type MatrixCellView = {
  releaseId: string;
  productId: string;
  vex: VexStatus | null;
  decision: Decision | null;
  rationale: string | null;
  severeIncidentFlag: boolean;
};

export type ToolCallView = {
  tool: string;
  toolArgs?: string;
  durationMs?: number;
  ok?: boolean;
  fallbackUsed?: boolean;
  unavailable?: boolean;
};

export type TimelineNoteView = {
  kind: string;
  title: string;
  body?: string;
  tone?: "neutral" | "warning" | "danger" | "success" | "info";
};

export type TimelineCardView = {
  key: string;
  agent: string;
  role: string;
  isEngine: boolean;
  working: boolean;
  toolCalls: ToolCallView[];
  claimIds: string[];
  verdicts: VerdictView[];
  notes: TimelineNoteView[];
  engineKinds: string[];
  at: string;
  reinvestigateSeq?: number;
};

export const AGENT_ROLES: Record<string, string> = {
  coordinator: "Plans the investigation",
  intel: "Maps components and exploitation signals",
  investigator: "Codesearch for exposure",
  verifier: "Proposes remediation target",
  reporting: "Drafts CRA reports",
  auditor: "Checks evidence and wording",
  engine: "Deterministic rules and clocks",
};