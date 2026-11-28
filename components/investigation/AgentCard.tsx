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

function verdictTone(verdict: string): "success" | "danger" | "warning" {
  if (verdict === "accepted") return "success";
  if (verdict === "needs_more_evidence") return "warning";
  return "danger";
}

export function AgentCard({
  card,
  claims,
  onEvidenceClick,
  onReinvestigate,
}: Props) {
  const blocked = card.verdicts.some(
    (v) => v.verdict === "rejected" || v.verdict === "needs_more_evidence",
  );

  return (
    <article
      className={`rounded-lg border p-3 shadow-sm motion-safe:transition-shadow ${
        card.isEngine
          ? "border-neutral-300 bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-900"
          : "border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-950"
      } ${blocked ? "border-red-500 ring-1 ring-red-500/30" : ""} ${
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

      {card.notes.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm" aria-label="Engine and plan events">
          {card.notes.map((n, i) => (
            <li
              key={`${n.kind}-${i}`}
              className={`rounded border px-2 py-1.5 break-words ${
                n.tone === "danger"
                  ? "border-red-400 bg-red-50/80 dark:bg-red-950/40"
                  : n.tone === "warning"
                    ? "border-amber-400 bg-amber-50/80 dark:bg-amber-950/30"
                    : n.tone === "success"
                      ? "border-emerald-400 bg-emerald-50/50"
                      : "border-neutral-200 bg-neutral-50/50 dark:border-neutral-600 dark:bg-neutral-900/50"
              }`}
            >
              <span className="font-medium">{n.title}</span>
              {n.body && (
                <p className="mt-1 text-xs leading-relaxed text-neutral-800 dark:text-neutral-200">
                  {n.body}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {card.toolCalls.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm" aria-label="Tool calls">
          {card.toolCalls.map((t, i) => (
            <li
              key={`${t.tool}-${i}`}
              className="rounded border border-neutral-100 px-2 py-1 dark:border-neutral-800"
            >
              <h4 className="font-mono text-xs font-semibold">{t.tool}</h4>
              {t.toolArgs && (
                <p className="mt-0.5 break-all font-mono text-[10px] text-neutral-600">
                  {t.toolArgs}
                </p>
              )}
              <div className="mt-1 flex flex-wrap gap-2">
                {t.durationMs !== undefined && (
                  <span className="text-neutral-500">{t.durationMs} ms</span>
                )}
                {t.ok === false && <Badge tone="danger">Failed</Badge>}
                {t.fallbackUsed && <Badge tone="warning">Snapshot fallback</Badge>}
                {t.unavailable && <Badge tone="muted">Source unavailable</Badge>}
              </div>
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
                <p className="mt-1 break-words text-neutral-700 dark:text-neutral-300">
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
        <ul className="mt-2 space-y-2 text-sm" aria-label="Audit verdicts">
          {card.verdicts.map((v) => {
            const tone = verdictTone(v.verdict);
            return (
              <li
                key={v.targetId}
                className={`rounded border px-2 py-1.5 break-words ${
                  tone === "success"
                    ? "border-emerald-400 bg-emerald-50/60 text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-100"
                    : tone === "warning"
                      ? "border-red-500 bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-100"
                      : "border-red-600 bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-100"
                }`}
              >
                <div className="font-semibold">
                  {v.verdict.replace(/_/g, " ").toUpperCase()} · {v.targetId}
                </div>
                <p className="mt-1 text-xs leading-relaxed">{v.reason}</p>
                {v.requiredEvidence && (
                  <p className="mt-1 text-xs font-medium">
                    Needs: {v.requiredEvidence}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {card.isEngine && card.engineKinds.length > 0 && (
        <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
          Event kinds: {card.engineKinds.join(", ")}
        </p>
      )}

      {card.reinvestigateSeq !== undefined && onReinvestigate && (
        <p className="mt-2 text-sm">
          <Link
            href="#timeline"
            className="font-medium text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-blue-300"
            onClick={() => onReinvestigate(`seq-${card.reinvestigateSeq}`)}
          >
            Follow-up work below ↓
          </Link>
        </p>
      )}
    </article>
  );
}