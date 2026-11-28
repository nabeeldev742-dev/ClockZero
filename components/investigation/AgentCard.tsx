"use client";

import Link from "next/link";

import type { ClaimView, TimelineCardView } from "@/lib/shared/ui-types";

import { Badge } from "./Badge";

type Props = {
  card: TimelineCardView;
  claims: Map<string, ClaimView>;
  onEvidenceClick: (id: string) => void;
  onReinvestigate?: (seqKey: string) => void;
};

export function AgentCard({
  card,
  claims,
  onEvidenceClick,
  onReinvestigate,
}: Props) {
  const rejected = card.verdicts.filter((v) => v.verdict === "rejected");

  return (
    <article
      className={`rounded-lg border p-3 shadow-sm motion-safe:transition-shadow ${
        card.isEngine
          ? "border-neutral-300 bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-900"
          : "border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-950"
      } ${rejected.length ? "border-red-500 ring-1 ring-red-500/30" : ""} ${
        card.working ? "motion-safe:animate-pulse" : ""
      }`}
      aria-live={card.working ? "polite" : undefined}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold capitalize">
            {card.isEngine ? "Engine" : card.agent.replace(/_/g, " ")}
          </h3>
          <p className="text-xs text-neutral-600 dark:text-neutral-400">{card.role}</p>
        </div>
        <time className="text-xs text-neutral-500" dateTime={card.at}>
          {new Date(card.at).toLocaleString()}
        </time>
      </header>

      {card.toolCalls.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm" aria-label="Tool calls">
          {card.toolCalls.map((t, i) => (
            <li key={`${t.tool}-${i}`} className="flex flex-wrap gap-2">
              <span className="font-mono text-xs">{t.tool}</span>
              {t.durationMs !== undefined && (
                <span className="text-neutral-500">{t.durationMs} ms</span>
              )}
              {t.fallbackUsed && <Badge tone="warning">Snapshot fallback</Badge>}
              {t.unavailable && <Badge tone="muted">Source unavailable</Badge>}
            </li>
          ))}
        </ul>
      )}

      {card.claimIds.length > 0 && (
        <ul className="mt-2 space-y-2" aria-label="Claims">
          {card.claimIds.map((id) => {
            const claim = claims.get(id);
            if (!claim) return null;
            const isRejected = claim.status === "rejected";
            return (
              <li
                key={id}
                className={`rounded border px-2 py-1.5 text-sm ${
                  isRejected ? "border-red-500 bg-red-50/50 dark:bg-red-950/30" : "border-neutral-200"
                }`}
              >
                <div className="font-medium">
                  {claim.type}{" "}
                  <span className="text-neutral-500">({claim.id})</span>
                </div>
                <p className="mt-1 text-neutral-700 dark:text-neutral-300">
                  {claim.statement}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {claim.evidenceIds.map((eid) => (
                    <button
                      key={eid}
                      type="button"
                      className="rounded focus-visible:ring-2 focus-visible:ring-blue-600"
                      onClick={() => onEvidenceClick(eid)}
                    >
                      <Badge>{eid}</Badge>
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {card.verdicts.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm" aria-label="Audit verdicts">
          {card.verdicts.map((v) => (
            <li
              key={v.targetId}
              className={
                v.verdict === "accepted"
                  ? "text-emerald-800 dark:text-emerald-200"
                  : "text-red-800 dark:text-red-200"
              }
            >
              <span className="font-medium">{v.verdict.toUpperCase()}</span>{" "}
              {v.targetId}: {v.reason}
            </li>
          ))}
        </ul>
      )}

      {card.isEngine && card.engineKinds.length > 0 && (
        <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
          Engine: {card.engineKinds.join(", ")}
        </p>
      )}

      {card.reinvestigateSeq !== undefined && onReinvestigate && (
        <Link
          href="#timeline"
          className="mt-2 inline-block text-sm font-medium text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-blue-300"
          onClick={() => onReinvestigate(`seq-${card.reinvestigateSeq}`)}
        >
          Reinvestigating →
        </Link>
      )}
    </article>
  );
}