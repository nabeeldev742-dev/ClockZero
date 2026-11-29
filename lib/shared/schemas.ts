import { z } from "zod";

export const VexStatus = z.enum([
  "affected",
  "not_affected",
  "fixed",
  "under_investigation",
]);
export type VexStatus = z.infer<typeof VexStatus>;

export const Justification = z.enum([
  "component_not_present",
  "vulnerable_code_not_present",
  "vulnerable_code_not_in_execute_path",
  "vulnerable_code_cannot_be_controlled_by_adversary",
  "inline_mitigations_already_exist",
]);
export type Justification = z.infer<typeof Justification>;

export const ClaimType = z.enum([
  "COMPONENT_PRESENT",
  "KNOWN_EXPLOITED",
  "PRODUCT_EXPLOITATION",
  "EXPOSURE",
  "REMEDIATION",
]);
export type ClaimType = z.infer<typeof ClaimType>;

export const Decision = z.enum([
  "REPORTABLE_CANDIDATE",
  "NEEDS_HUMAN_DECISION",
  "NOT_REPORTABLE",
  "NOT_REPORTABLE_CONTESTED",
  "CONFLICT",
]);
export type Decision = z.infer<typeof Decision>;

export const EvidenceKind = z.enum([
  "SBOM",
  "OSV",
  "KEV",
  "EUVD",
  "EPSS",
  "CODE",
  "BUILD",
  "CONFIG",
  "ADVISORY",
  "INCIDENT",
  "FLEET",
]);
export type EvidenceKind = z.infer<typeof EvidenceKind>;

const claimDraftShape = {
  type: ClaimType,
  releaseId: z.string().optional(),
  cve: z.string(),
  statement: z.string().max(1000),
  vex: VexStatus.optional(),
  justification: Justification.optional(),
  evidenceIds: z.array(z.string()).min(1),
  counterEvidenceIds: z.array(z.string()).default([]),
  openQuestions: z.array(z.string()).default([]),
  confidence: z.enum(["high", "medium", "low"]),
};

export const ClaimDraftBase = z.object(claimDraftShape);
export type ClaimDraftBase = z.infer<typeof ClaimDraftBase>;

export const ClaimDraft = ClaimDraftBase.refine(
  (c) => (c.type === "KNOWN_EXPLOITED") === (c.releaseId === undefined),
  {
    message:
      "KNOWN_EXPLOITED is CVE-level (no releaseId); every other claim type needs a releaseId",
  },
);
export type ClaimDraft = z.infer<typeof ClaimDraft>;

export const AuditVerdict = z.object({
  targetId: z.string(),
  verdict: z.enum(["accepted", "rejected", "needs_more_evidence"]),
  reason: z.string().max(1000),
  requiredEvidence: z.string().optional(),
});
export type AuditVerdict = z.infer<typeof AuditVerdict>;

export const PlanStep = z.object({
  agent: z.enum(["intel", "investigator", "verifier", "reporting", "auditor"]),
  releaseIds: z.array(z.string()),
  task: z.string().max(500),
  reason: z.string().max(500),
});
export type PlanStep = z.infer<typeof PlanStep>;

export const Verification = z.object({
  V1_advisory_rescan: z.enum(["pass", "fail"]),
  V2_build: z.literal("not_verified"),
  V3_regression: z.literal("not_verified"),
  V4_fleet_rollout: z.literal("not_verified"),
});
export type Verification = z.infer<typeof Verification>;

export const ReportDraft = z.object({
  kind: z.enum(["early_warning", "notification", "user_advisory"]),
  sentences: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      claimIds: z.array(z.string()).min(1),
    }),
  ),
});
export type ReportDraft = z.infer<typeof ReportDraft>;

export const ClaimStatus = z.enum([
  "proposed",
  "accepted",
  "rejected",
  "superseded",
]);
export type ClaimStatus = z.infer<typeof ClaimStatus>;

export const AgentId = z.enum([
  "coordinator",
  "intel",
  "investigator",
  "verifier",
  "reporting",
  "auditor",
  "engine",
]);
export type AgentId = z.infer<typeof AgentId>;

/** Claim shape used by domain decision input (no Zod parse required in tests). */
export type ClaimRecord = {
  id: string;
  type: ClaimType;
  cve: string;
  releaseId?: string | null;
  vex?: VexStatus | null;
  justification?: Justification | null;
  evidenceIds: string[];
  status: ClaimStatus;
};