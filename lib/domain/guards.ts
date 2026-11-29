import type { ClaimDraft, EvidenceKind, ReportDraft } from "@/lib/shared/schemas";

export type GuardCode =
  | "G1_UNKNOWN_EVIDENCE"
  | "G2_EPSS_ONLY"
  | "G3_UNJUSTIFIED_NOT_AFFECTED"
  | "G4_RELEASE_MISMATCH"
  | "G5_SIMULATED_UNLABELLED";

export type GuardViolation = {
  code: GuardCode;
  targetId: string;
  message: string;
};

export type EvidenceIndexEntry = {
  id: string;
  kind: EvidenceKind;
  simulated: boolean;
  releaseId?: string;
};

export type GuardContext = {
  evidenceIndex: Map<string, EvidenceIndexEntry>;
};

function unknownEvidence(
  evidenceIds: string[],
  index: Map<string, EvidenceIndexEntry>,
): string | null {
  for (const id of evidenceIds) {
    if (!index.has(id)) return id;
  }
  return null;
}

/** Pass claims with their `id` (CL-0001…) so a violation names the exact claim; one release can have several. */
export function guardClaims(
  claims: (ClaimDraft & { id?: string })[],
  ctx: GuardContext,
): GuardViolation[] {
  const out: GuardViolation[] = [];

  for (const claim of claims) {
    const targetId = claim.id ?? claim.releaseId ?? claim.cve;
    const bad = unknownEvidence(claim.evidenceIds, ctx.evidenceIndex);
    if (bad) {
      out.push({
        code: "G1_UNKNOWN_EVIDENCE",
        targetId,
        message: `Unknown evidence id ${bad} on claim.`,
      });
      continue;
    }

    if (claim.type === "KNOWN_EXPLOITED") {
      const kinds = claim.evidenceIds.map(
        (id) => ctx.evidenceIndex.get(id)?.kind,
      );
      const hasKevOrEuvd = kinds.some((k) => k === "KEV" || k === "EUVD");
      if (!hasKevOrEuvd) {
        out.push({
          code: "G2_EPSS_ONLY",
          targetId,
          message: "KNOWN_EXPLOITED requires KEV or EUVD evidence.",
        });
      }
    }

    if (claim.vex === "not_affected") {
      if (!claim.justification) {
        out.push({
          code: "G3_UNJUSTIFIED_NOT_AFFECTED",
          targetId,
          message: "not_affected requires a justification.",
        });
      } else if (claim.justification === "component_not_present") {
        const hasSbom = claim.evidenceIds.some(
          (id) => ctx.evidenceIndex.get(id)?.kind === "SBOM",
        );
        if (!hasSbom) {
          out.push({
            code: "G3_UNJUSTIFIED_NOT_AFFECTED",
            targetId,
            message:
              "component_not_present requires at least one SBOM evidence.",
          });
        }
      } else {
        const hasCode = claim.evidenceIds.some((id) => {
          const kind = ctx.evidenceIndex.get(id)?.kind;
          return kind === "CODE" || kind === "BUILD" || kind === "CONFIG";
        });
        if (!hasCode) {
          out.push({
            code: "G3_UNJUSTIFIED_NOT_AFFECTED",
            targetId,
            message:
              "not_affected requires CODE, BUILD, or CONFIG evidence for this justification.",
          });
        }
      }
    }

    if (claim.type === "PRODUCT_EXPLOITATION" && claim.releaseId) {
      for (const id of claim.evidenceIds) {
        const ev = ctx.evidenceIndex.get(id);
        if (
          ev?.releaseId &&
          ev.releaseId !== claim.releaseId
        ) {
          out.push({
            code: "G4_RELEASE_MISMATCH",
            targetId,
            message: `Evidence ${id} names release ${ev.releaseId}, not ${claim.releaseId}.`,
          });
        }
      }
    }
  }

  return out;
}

export function guardReportSentences(
  report: ReportDraft,
  claimsById: Map<string, { evidenceIds: string[] }>,
  ctx: GuardContext,
): GuardViolation[] {
  const out: GuardViolation[] = [];

  for (const sentence of report.sentences) {
    let usesSimulated = false;
    for (const claimId of sentence.claimIds) {
      const claim = claimsById.get(claimId);
      if (!claim) continue;
      for (const evId of claim.evidenceIds) {
        if (ctx.evidenceIndex.get(evId)?.simulated) {
          usesSimulated = true;
        }
      }
    }
    if (usesSimulated && !/\bSIMULATED\b/.test(sentence.text)) {
      out.push({
        code: "G5_SIMULATED_UNLABELLED",
        targetId: sentence.id,
        message: "Sentence citing simulated evidence must contain SIMULATED.",
      });
    }
  }

  return out;
}

export function runGuards(
  claims: ClaimDraft[],
  reports: ReportDraft[],
  claimsById: Map<string, { evidenceIds: string[] }>,
  ctx: GuardContext,
): GuardViolation[] {
  return [
    ...guardClaims(claims, ctx),
    ...reports.flatMap((report) =>
      guardReportSentences(report, claimsById, ctx),
    ),
  ];
}