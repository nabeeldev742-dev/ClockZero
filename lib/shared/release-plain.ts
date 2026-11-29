import type { Justification } from "./schemas";
import type { VexStatus } from "./schemas";
import type { MatrixCellView } from "./ui-types";

export type ReleaseListTone = "danger" | "warning" | "success" | "info";

export type ReleaseListRow = {
  releaseId: string;
  title: string;
  statusLabel: string;
  tone: ReleaseListTone;
  reason: string;
};

function plainReason(
  vex: VexStatus | null,
  justification: Justification | undefined,
  rationale: string | null,
): string {
  if (justification === "component_not_present") {
    return "Doesn't include the vulnerable library";
  }
  if (
    justification === "vulnerable_code_not_present" ||
    vex === "not_affected"
  ) {
    return "Uses a safe version or the vulnerable code is not present";
  }
  if (justification === "inline_mitigations_already_exist") {
    return "Protected by a build step";
  }
  if (justification === "vulnerable_code_not_in_execute_path") {
    return "Vulnerable code is not on a reachable path";
  }
  if (vex === "affected") {
    return "Vulnerable code is reachable";
  }
  if (vex === "fixed") {
    return "A patched version is available";
  }
  if (rationale) return rationale;
  return "Still under review";
}

export function buildReleaseListRows(
  matrix: MatrixCellView[],
  claims: { releaseId?: string; justification?: string }[],
): ReleaseListRow[] {
  return matrix.map((cell) => {
    const exposure = claims.find(
      (c) => c.releaseId === cell.releaseId,
    );
    const justification = exposure?.justification as
      | Justification
      | undefined;

    let statusLabel = "Under review";
    let tone: ReleaseListTone = "warning";

    if (cell.decision === "REPORTABLE_CANDIDATE") {
      statusLabel = "Must report";
      tone = "danger";
    } else if (
      cell.decision === "NEEDS_HUMAN_DECISION" ||
      cell.decision === "NOT_REPORTABLE_CONTESTED" ||
      cell.decision === "CONFLICT" ||
      cell.vex === "under_investigation"
    ) {
      statusLabel = "Needs decision";
      tone = "warning";
    } else if (cell.vex === "fixed") {
      statusLabel = "Fixed";
      tone = "info";
    } else if (cell.vex === "not_affected" || cell.decision === "NOT_REPORTABLE") {
      statusLabel = "Safe";
      tone = "success";
    }

    const [product, ver] = cell.releaseId.split("@");
    const title = ver ? `${product} ${ver}` : cell.releaseId;

    return {
      releaseId: cell.releaseId,
      title,
      statusLabel,
      tone,
      reason: plainReason(cell.vex, justification, cell.rationale),
    };
  });
}