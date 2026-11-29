import { ChevronRight } from "lucide-react";

import type { ReleaseListRow } from "@/lib/shared/release-plain";

const TONE_CLASS: Record<ReleaseListRow["tone"], string> = {
  danger: "border-cz-danger/40 bg-cz-danger/10 text-cz-danger",
  warning: "border-cz-warning/40 bg-cz-warning/10 text-cz-warning",
  success: "border-cz-success/40 bg-cz-success/10 text-cz-success",
  info: "border-cz-info/40 bg-cz-info/10 text-cz-info",
};

type Props = {
  rows: ReleaseListRow[];
  onSelect: (releaseId: string) => void;
};

export function ReleaseList({ rows, onSelect }: Props) {
  return (
    <section aria-label="Releases" className="cz-glass flex flex-col gap-4 p-6">
      <h2 className="cz-h3">Releases</h2>
      <ul className="divide-y divide-cz-border">
        {rows.map((row) => (
          <li key={row.releaseId}>
            <button
              type="button"
              className="flex w-full flex-wrap items-center gap-3 py-4 text-left transition-colors hover:bg-white/[0.02]"
              onClick={() => onSelect(row.releaseId)}
            >
              <span className="min-w-[8rem] flex-1 font-display font-semibold">
                {row.title}
              </span>
              <span
                className={`rounded-pill border px-3 py-1 text-xs font-medium ${TONE_CLASS[row.tone]}`}
              >
                {row.statusLabel}
              </span>
              <span className="w-full text-sm text-cz-secondary sm:w-auto sm:flex-1">
                {row.reason}
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-cz-muted"
                strokeWidth={1.75}
                aria-hidden
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}