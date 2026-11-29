import type { DecisionView, MatrixCellView } from "./ui-types";

const ACTIVE = new Set([
  "created",
  "investigating",
  "deciding",
  "drafting",
]);

function cveShortName(cve: string): string {
  if (cve === "CVE-2021-44228") return "Log4Shell";
  return cve;
}

export function buildVerdictSentence(
  matrix: MatrixCellView[],
  decisions: DecisionView[],
  runStatus: string,
  cve: string,
): string {
  const n = matrix.length;
  const label = cveShortName(cve);

  if (ACTIVE.has(runStatus)) {
    return `Checking which of your ${n} release${n === 1 ? "" : "s"} are affected by ${label}…`;
  }

  let mustReport = 0;
  let safe = 0;
  let needsHuman = 0;
  let fixed = 0;

  for (const cell of matrix) {
    const d = decisions.find((x) => x.releaseId === cell.releaseId);
    if (d?.decision === "REPORTABLE_CANDIDATE") {
      mustReport += 1;
      continue;
    }
    if (cell.vex === "fixed") {
      fixed += 1;
      continue;
    }
    if (
      d?.decision === "NEEDS_HUMAN_DECISION" ||
      d?.decision === "NOT_REPORTABLE_CONTESTED" ||
      d?.decision === "CONFLICT" ||
      cell.vex === "under_investigation"
    ) {
      needsHuman += 1;
      continue;
    }
    safe += 1;
  }

  const parts: string[] = [];
  if (mustReport > 0) {
    parts.push(
      `${mustReport} release${mustReport === 1 ? " is" : "s are"} affected and must be reported`,
    );
  }
  if (safe > 0) {
    parts.push(`${safe} ${safe === 1 ? "is" : "are"} safe`);
  }
  if (fixed > 0) {
    parts.push(`${fixed} ${fixed === 1 ? "has" : "have"} a fix available`);
  }
  if (needsHuman > 0) {
    parts.push(
      `${needsHuman} need${needsHuman === 1 ? "s" : ""} a human decision`,
    );
  }

  if (parts.length === 0) {
    return `Reviewed ${n} release${n === 1 ? "" : "s"} for ${label}.`;
  }

  return `${parts.join(". ")}.`;
}