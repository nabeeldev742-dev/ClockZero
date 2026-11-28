import { deterministicVex } from "@/lib/domain/vex";
import type { ClaimRow } from "./types";
import { earlierReleasesOfProduct } from "./scenario";

export function releaseHasE1(
  releaseId: string,
  claims: ClaimRow[],
  cve: string,
): boolean {
  return claims.some(
    (c) =>
      c.status === "accepted" &&
      c.type === "COMPONENT_PRESENT" &&
      c.releaseId === releaseId &&
      c.cve === cve,
  );
}

export function globalE2(claims: ClaimRow[], cve: string): boolean {
  return claims.some(
    (c) =>
      c.status === "accepted" &&
      c.type === "KNOWN_EXPLOITED" &&
      c.cve === cve,
  );
}

export function buildEngineVexClaims(input: {
  cve: string;
  releaseIds: string[];
  claims: ClaimRow[];
  sbomEvidenceId: (releaseId: string) => string | null;
}): Omit<ClaimRow, "id" | "status">[] {
  const e2 = globalE2(input.claims, input.cve);
  const out: Omit<ClaimRow, "id" | "status">[] = [];

  for (const releaseId of input.releaseIds) {
    if (
      input.claims.some(
        (c) => c.releaseId === releaseId && c.type === "EXPOSURE",
      )
    ) {
      continue;
    }

    const hasE1 = releaseHasE1(releaseId, input.claims, input.cve);
    const packagePresent = hasE1;
    const earlierWithE1 = earlierReleasesOfProduct(releaseId).some((r) =>
      releaseHasE1(r, input.claims, input.cve),
    );

    const verdict = deterministicVex({
      packagePresent,
      hasE1,
      hasE2: e2,
      earlierReleaseOfSameProductHasE1: earlierWithE1,
    });

    if (verdict === "investigate") continue;

    const evId = input.sbomEvidenceId(releaseId) ?? "EV-0001";
    out.push({
      agent: "engine",
      type: "EXPOSURE",
      cve: input.cve,
      releaseId,
      statement: verdict.statement,
      vex: verdict.vex,
      justification: verdict.justification,
      evidenceIds: [evId],
      counterEvidenceIds: [],
      openQuestions: [],
      confidence: "high",
    });
  }

  return out;
}

export function releasesNeedingInvestigator(
  releaseIds: string[],
  claims: ClaimRow[],
  cve: string,
): string[] {
  if (!globalE2(claims, cve)) return [];
  return releaseIds.filter((releaseId) => {
    if (!releaseHasE1(releaseId, claims, cve)) return false;
    const engineVex = claims.find(
      (c) =>
        c.agent === "engine" &&
        c.type === "EXPOSURE" &&
        c.releaseId === releaseId &&
        c.status === "accepted",
    );
    if (engineVex?.vex === "under_investigation") return false;
    return !claims.some(
      (c) =>
        c.type === "EXPOSURE" &&
        c.releaseId === releaseId &&
        c.agent !== "engine" &&
        c.status !== "rejected",
    );
  });
}