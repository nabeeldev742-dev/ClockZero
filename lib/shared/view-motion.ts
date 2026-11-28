import type { MatrixCellView, TimelineCardView } from "./ui-types";

export function cardHasRejectedVerdict(card: TimelineCardView): boolean {
  return card.verdicts.some((v) => v.verdict === "rejected");
}

export function cardHasReplan(card: TimelineCardView): boolean {
  return card.notes.some((n) => n.kind === "replan.triggered");
}

export function matrixCellKey(cell: MatrixCellView): string {
  return `${cell.productId}::${cell.releaseId}`;
}

export function matrixSignature(cell: MatrixCellView): string {
  return `${cell.vex ?? ""}|${cell.decision ?? ""}`;
}