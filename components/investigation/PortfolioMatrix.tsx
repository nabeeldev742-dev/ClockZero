"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";

import { decisionBadgeTone } from "@/lib/shared/investigation-view";
import {
  matrixCellKey,
  matrixSignature,
} from "@/lib/shared/view-motion";
import type { MatrixCellView } from "@/lib/shared/ui-types";

import { useMotionSafe } from "@/components/motion/useMotionSafe";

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
  const reduceMotion = useMotionSafe();
  const sigRef = useRef<Record<string, string>>({});
  const badgeRefs = useRef<Map<string, HTMLSpanElement>>(new Map());

  useEffect(() => {
    if (reduceMotion) {
      cells.forEach((c) => {
        sigRef.current[matrixCellKey(c)] = matrixSignature(c);
      });
      return;
    }
    for (const cell of cells) {
      const key = matrixCellKey(cell);
      const next = matrixSignature(cell);
      const prev = sigRef.current[key];
      if (prev !== undefined && prev !== next) {
        const badge = badgeRefs.current.get(key);
        if (badge) {
          gsap.fromTo(
            badge,
            { scale: 1.2, backgroundColor: "rgba(56, 189, 248, 0.35)" },
            {
              scale: 1,
              duration: 0.45,
              ease: "back.out(2)",
              clearProps: "backgroundColor",
            },
          );
        }
      }
      sigRef.current[key] = next;
    }
  }, [cells, reduceMotion]);

  const byProduct = PRODUCTS.map((p) => ({
    ...p,
    releases: cells
      .filter((c) => c.productId === p.id)
      .sort((a, b) => a.releaseId.localeCompare(b.releaseId)),
  }));

  return (
    <section aria-label="Portfolio matrix" className="glass-panel min-w-0 p-cz-4">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">
        Portfolio matrix
      </h2>
      <div className="overflow-x-auto rounded-lg border border-white/12">
        <table className="w-full min-w-[min(100%,20rem)] text-left text-sm text-slate-200">
          <thead>
            <tr className="border-b border-white/10 bg-white/5">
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
              <tr key={row.id} className="border-b border-white/10 last:border-0">
                <th scope="row" className="p-2 font-medium align-top">
                  {row.name}
                </th>
                {row.releases.map((cell) => {
                  const selected = selectedReleaseId === cell.releaseId;
                  const reportable = cell.decision === "REPORTABLE_CANDIDATE";
                  const cellKey = matrixCellKey(cell);
                  return (
                    <td key={cell.releaseId} className="p-2 align-top">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectRelease(selected ? null : cell.releaseId)
                        }
                        className={`w-full max-w-[11rem] rounded border p-2 text-left focus-visible:ring-2 focus-visible:ring-sky-400 ${
                          selected
                            ? "border-sky-400/60 bg-sky-500/15"
                            : "border-white/12 bg-white/[0.03] hover:bg-white/[0.06]"
                        } ${reportable ? "matrix-reportable-ring" : ""}`}
                        aria-pressed={selected}
                      >
                        <div className="font-mono text-xs break-all text-slate-300">
                          {cell.releaseId.split("@")[1]}
                        </div>
                        <div className="mt-1 flex flex-col gap-1">
                          <Badge tone={cell.vex ? "neutral" : "muted"}>
                            VEX: {cell.vex ?? "—"}
                          </Badge>
                          <span
                            ref={(node) => {
                              if (node) badgeRefs.current.set(cellKey, node);
                              else badgeRefs.current.delete(cellKey);
                            }}
                            className="inline-block"
                          >
                            <Badge tone={decisionBadgeTone(cell.decision)}>
                              Decision: {formatDecision(cell.decision)}
                            </Badge>
                          </span>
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
                    <td key={`pad-${i}`} className="p-2 text-slate-500">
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