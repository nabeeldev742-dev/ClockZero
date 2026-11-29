import { deterministicVex } from "@/lib/domain/vex";
import type { ScenarioConfig } from "./scenario-types";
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
      c.status === "accepted" && c.type === "KNOWN_EXPLOITED" && c.cve === cve,
  );
}

export function buildEngineVexClaims(input: {
  scenario: ScenarioConfig;
  cve: string;
  releaseIds: string[];
  claims: ClaimRow[];
  /** Does the release's SBOM contain the vulnerable package at any version? */
  packagePresent: (releaseId: string) => boolean;
  /** SBOM evidence id for the release; the engine records one if Intel did not. */
  sbomEvidenceId: (releaseId: string) => string;
}): Omit<ClaimRow, "id" | "status">[] {
  const e2 = globalE2(input.claims, input.cve);
  // A KNOWN_EXPLOITED claim that is not accepted (yet) must not freeze E1 releases as "not investigated":
  // wait for Intel to be re-run instead of writing under_investigation.
  const e2Unsettled =
    !e2 &&
    input.claims.some(
      (c) => c.type === "KNOWN_EXPLOITED" && c.cve === input.cve,
    );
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
    const packagePresent = hasE1 || input.packagePresent(releaseId);
    const earlierWithE1 = earlierReleasesOfProduct(
      input.scenario,
      releaseId,
    ).some((r) => releaseHasE1(r, input.claims, input.cve));

    const verdict = deterministicVex({
      packagePresent,
      hasE1,
      hasE2: e2,
      earlierReleaseOfSameProductHasE1: earlierWithE1,
      bomGaps: input.scenario.resolutionGaps?.[releaseId],
    });

    if (verdict === "investigate") continue;
    if (verdict.vex === "under_investigation" && e2Unsettled) continue;

    const evId = input.sbomEvidenceId(releaseId);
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
