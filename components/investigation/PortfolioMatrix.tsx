"use client";

import { decisionBadgeTone } from "@/lib/shared/investigation-view";
import type { MatrixCellView } from "@/lib/shared/ui-types";

import { Badge } from "./Badge";

const PRODUCTS = [
  { id: "nw-gateway", name: "NW-Gateway" },
  { id: "nw-servicetool", name: "NW-ServiceTool" },
  { id: "nw-portal", name: "NW-Portal" },
] as const;

function formatDecision(decision: string | null): string {
  if (!decision) return "Pending";
  return decision.replace(/_/g, " ");
}

type Props = {
  cells: MatrixCellView[];
  selectedReleaseId: string | null;
  onSelectRelease: (releaseId: string | null) => void;
};

export function PortfolioMatrix({
  cells,
  selectedReleaseId,
  onSelectRelease,
}: Props) {
  const byProduct = PRODUCTS.map((p) => ({
    ...p,
    releases: cells
      .filter((c) => c.productId === p.id)
      .sort((a, b) => a.releaseId.localeCompare(b.releaseId)),
  }));

  return (
    <section aria-label="Portfolio matrix" className="min-w-0">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
        Portfolio matrix
      </h2>
      <div className="overflow-x-auto rounded-lg border border-neutral-200 dark:border-neutral-700">
        <table className="w-full min-w-[min(100%,20rem)] text-left text-sm">
          <thead>
            <tr className="border-b bg-neutral-50 dark:bg-neutral-900">
              <th className="p-2 font-medium">Product</th>
              {byProduct[0]?.releases.map((_, i) => (
                <th key={i} className="p-2 font-medium">
                  Release
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {byProduct.map((row) => (
              <tr key={row.id} className="border-b last:border-0">
                <th scope="row" className="p-2 font-medium align-top">
                  {row.name}
                </th>
                {row.releases.map((cell) => {
                  const selected = selectedReleaseId === cell.releaseId;
                  return (
                    <td key={cell.releaseId} className="p-2 align-top">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectRelease(selected ? null : cell.releaseId)
                        }
                        className={`w-full max-w-[11rem] rounded border p-2 text-left focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          selected
                            ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40"
                            : "border-neutral-200 hover:bg-neutral-50 dark:border-neutral-600"
                        }`}
                        aria-pressed={selected}
                      >
                        <div className="font-mono text-xs break-all">
                          {cell.releaseId.split("@")[1]}
                        </div>
                        <div className="mt-1 flex flex-col gap-1">
                          <Badge tone={cell.vex ? "neutral" : "muted"}>
                            VEX: {cell.vex ?? "—"}
                          </Badge>
                          <Badge tone={decisionBadgeTone(cell.decision)}>
                            Decision: {formatDecision(cell.decision)}
                          </Badge>
                          {cell.severeIncidentFlag && (
                            <Badge tone="simulated">Severe incident (E4)</Badge>
                          )}
                        </div>
                      </button>
                    </td>
                  );
                })}
                {row.releases.length < 2 &&
                  Array.from({ length: 2 - row.releases.length }).map((_, i) => (
                    <td key={`pad-${i}`} className="p-2 text-neutral-400">
                      —
                    </td>
                  ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}