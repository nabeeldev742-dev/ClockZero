import { z } from "zod";

import {
  AuditVerdict,
  ClaimDraft,
  ClaimDraftBase,
  PlanStep,
  ReportDraft,
  Verification,
  VexStatus,
} from "@/lib/shared/schemas";

export const CoordinatorOutputSchema = z.object({
  steps: z.array(PlanStep),
  rationale: z.string().max(1000),
});
export type CoordinatorOutput = z.infer<typeof CoordinatorOutputSchema>;

export const CoordinatorOutputBaseSchema = CoordinatorOutputSchema;

// "No new claims" is a valid answer for a focused re-plan step (live run 28 Nov: Intel omitted `claims` and the
// run failed), so missing lists default to empty instead of failing validation.
export const IntelOutputBaseSchema = z.object({
  claims: z.array(ClaimDraftBase).default([]),
  releaseSummaries: z
    .array(
      z.object({
        releaseId: z.string(),
        summary: z.string().max(600),
      }),
    )
    .default([]),
});

export const IntelOutputSchema = z.object({
  claims: z.array(ClaimDraft).default([]),
  releaseSummaries: IntelOutputBaseSchema.shape.releaseSummaries,
});
export type IntelOutput = z.infer<typeof IntelOutputSchema>;

export const InvestigatorOutputBaseSchema = z.object({
  claim: ClaimDraftBase.extend({
    type: z.literal("EXPOSURE"),
    vex: VexStatus,
    releaseId: z.string(),
  }),
});

export const InvestigatorOutputSchema = z
  .object({
    claim: ClaimDraft,
  })
  .refine((o) => o.claim.type === "EXPOSURE" && o.claim.vex !== undefined, {
    message: "Investigator must output one EXPOSURE claim with vex",
  });
export type InvestigatorOutput = z.infer<typeof InvestigatorOutputSchema>;

export const VerifierOutputBaseSchema = z.object({
  claim: ClaimDraftBase.extend({
    type: z.literal("REMEDIATION"),
    releaseId: z.string(),
  }),
  targetPurl: z.string(),
  changeSummary: z.string().max(1000),
  verification: Verification,
  openQuestions: z.array(z.string()).default([]),
});

export const VerifierOutputSchema = VerifierOutputBaseSchema.superRefine(
  (val, ctx) => {
    const claimCheck = ClaimDraft.safeParse(val.claim);
    if (!claimCheck.success) {
      for (const issue of claimCheck.error.issues) {
        ctx.addIssue({ ...issue, path: ["claim", ...issue.path] });
      }
    }
  },
);
export type VerifierOutput = z.infer<typeof VerifierOutputSchema>;

export const ReportingOutputSchema = z.object({
  reports: z.array(ReportDraft).min(1).max(3),
});
export type ReportingOutput = z.infer<typeof ReportingOutputSchema>;

export const ReportingOutputBaseSchema = ReportingOutputSchema;

export const AuditorOutputSchema = z.object({
  verdicts: z.array(AuditVerdict).min(1),
});
export type AuditorOutput = z.infer<typeof AuditorOutputSchema>;

export const AuditorOutputBaseSchema = AuditorOutputSchema;
