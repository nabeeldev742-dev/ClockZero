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

const noteSurface = {
  danger: "border-red-400/50 bg-red-500/10 text-red-100",
  warning: "border-amber-400/50 bg-amber-500/10 text-amber-50",
  success: "border-emerald-400/50 bg-emerald-500/10 text-emerald-50",
  info: "border-sky-400/40 bg-sky-500/10 text-slate-100",
  neutral: "border-white/15 bg-white/5 text-slate-200",
} as const;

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
      data-agent={card.isEngine ? "engine" : card.agent}
      className={`rounded-lg border p-cz-3 motion-safe:transition-shadow ${
        card.isEngine
          ? "border-slate-400/35 bg-slate-500/10"
          : "border-white/12 bg-white/[0.04]"
      } ${blocked ? "border-red-400/60 ring-1 ring-red-400/30" : ""} ${
        card.working ? "motion-safe:animate-pulse" : ""
      }`}
      aria-live={card.working ? "polite" : undefined}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold capitalize text-slate-100">
            {card.isEngine ? "Engine" : card.agent.replace(/_/g, " ")}
          </h3>
          <p className="text-xs text-slate-400">{card.role}</p>
        </div>
        <time className="text-xs text-slate-500" dateTime={card.at}>
          {new Date(card.at).toLocaleString()}
        </time>
      </header>

      {card.notes.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm" aria-label="Engine and plan events">
          {card.notes.map((n, i) => (
            <li
              key={`${n.kind}-${i}`}
              className={`rounded border px-2 py-1.5 break-words ${
                noteSurface[n.tone === "danger" ? "danger" : n.tone === "warning" ? "warning" : n.tone === "success" ? "success" : n.tone === "info" ? "info" : "neutral"]
              }`}
            >
              <span className="font-medium">{n.title}</span>
              {n.body && (
                <p className="mt-1 text-xs leading-relaxed opacity-90">{n.body}</p>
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
              className="rounded border border-white/10 bg-black/10 px-2 py-1"
            >
              <h4 className="font-mono text-xs font-semibold text-slate-200">
                {t.tool}
              </h4>
              {t.toolArgs && (
                <p className="mt-0.5 break-all font-mono text-[10px] text-slate-400">
                  {t.toolArgs}
                </p>
              )}
              <div className="mt-1 flex flex-wrap gap-2">
                {t.durationMs !== undefined && (
                  <span className="text-slate-500">{t.durationMs} ms</span>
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
                  isRejected
                    ? "border-red-400/50 bg-red-500/10"
                    : "border-white/12 bg-white/[0.03]"
                }`}
              >
                <div className="font-medium text-slate-100">
                  {claim.type}{" "}
                  <span className="text-slate-500">({claim.id})</span>
                </div>
                <p className="mt-1 break-words text-slate-300">{claim.statement}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {claim.evidenceIds.map((eid) => (
                    <button
                      key={eid}
                      type="button"
                      className="rounded focus-visible:ring-2 focus-visible:ring-sky-400"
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
                    ? "border-emerald-400/50 bg-emerald-500/10 text-emerald-50"
                    : tone === "warning"
                      ? "border-amber-400/50 bg-amber-500/10 text-amber-50"
                      : "border-red-400/50 bg-red-500/10 text-red-100"
                }`}
              >
                <div className="font-semibold">
                  {v.verdict.replace(/_/g, " ").toUpperCase()} · {v.targetId}
                </div>
                <p className="mt-1 text-xs leading-relaxed opacity-90">{v.reason}</p>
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
        <p className="mt-2 text-xs text-slate-400">
          Event kinds: {card.engineKinds.join(", ")}
        </p>
      )}

      {card.reinvestigateSeq !== undefined && onReinvestigate && (
        <p className="mt-2 text-sm">
          <Link
            href="#timeline"
            className="font-medium text-sky-300 underline focus-visible:ring-2 focus-visible:ring-sky-400"
            onClick={() => onReinvestigate(`seq-${card.reinvestigateSeq}`)}
          >
            Follow-up work below ↓
          </Link>
        </p>
      )}
    </article>
  );
}