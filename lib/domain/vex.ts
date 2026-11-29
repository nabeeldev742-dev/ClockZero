import type { Justification, VexStatus } from "@/lib/shared/schemas";

export type DeterministicVexInput = {
  packagePresent: boolean;
  hasE1: boolean;
  hasE2: boolean;
  earlierReleaseOfSameProductHasE1: boolean;
  /**
   * Dependencies that could not be resolved for this release (no exact version, resolver failure). When the
   * package is not found but this is non-empty, absence is NOT proven. Omitted = complete (demo SBOMs).
   */
  bomGaps?: string[];
};

export type DeterministicVexResult =
  | {
      vex: VexStatus;
      justification?: Justification;
      statement: string;
    }
  | "investigate";

const NO_E2_STATEMENT =
  "Not investigated under the CRA clock: no evidence of active exploitation; handled by normal vulnerability management.";

export function deterministicVex(
  input: DeterministicVexInput,
): DeterministicVexResult {
  if (!input.packagePresent && (input.bomGaps?.length ?? 0) > 0) {
    const gaps = input.bomGaps!;
    return {
      vex: "under_investigation",
      statement: `Vulnerable package not found, but the bill of materials is incomplete (${gaps.length} unresolved: ${gaps.slice(0, 3).join("; ")}${gaps.length > 3 ? "; …" : ""}). Absence is not proven; a human must confirm.`,
    };
  }

  if (!input.packagePresent) {
    return {
      vex: "not_affected",
      justification: "component_not_present",
      statement:
        "Vulnerable package is not present in this release's bill of materials.",
    };
  }

  if (!input.hasE1) {
    if (input.earlierReleaseOfSameProductHasE1) {
      return {
        vex: "fixed",
        statement:
          "Component present but version is outside the alert CVE affected range; an earlier release carries the vulnerable version.",
      };
    }
    return {
      vex: "not_affected",
      justification: "vulnerable_code_not_present",
      statement:
        "Component line matches the ecosystem but OSV does not match the alert CVE for this version.",
    };
  }

  if (!input.hasE2) {
    return {
      vex: "under_investigation",
      statement: NO_E2_STATEMENT,
    };
  }

  return "investigate";
}