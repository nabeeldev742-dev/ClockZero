import { ArrowRight, CircleDot } from "lucide-react";

import type { KeyMomentView } from "@/lib/shared/room-view";

type Props = {
  moments: KeyMomentView[];
  totalEvents: number;
  onOpenEvidence: (ids: string[]) => void;
  onExpandLog: () => void;
};

export function KeyMoments({
  moments,
  totalEvents,
  onOpenEvidence,
  onExpandLog,
}: Props) {
  return (
    <section aria-label="What happened" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="cz-h3">What happened</h2>
        <button
          type="button"
          className="cz-link inline-flex items-center gap-1 text-sm"
          onClick={onExpandLog}
        >
          All {totalEvents} events
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
      {moments.length === 0 && (
        <p className="text-sm text-cz-muted">
          Key moments appear as the agents work.
        </p>
      )}
      {moments.map((m) => (
        <article
          key={m.id}
          className={`flex gap-3.5 rounded-[14px] border p-4 ${toneClass(m.tone)}`}
        >
          <MomentIcon tone={m.tone} />
          <div className="flex min-w-0 flex-col gap-1">
            <strong className="text-sm">{m.title}</strong>
            {m.tone === "simulated" && (
              <span className="cz-chip w-fit border-[rgba(183,148,246,.45)] bg-[rgba(183,148,246,.1)] text-cz-simulated">
                SIMULATED
              </span>
            )}
            <p className="text-sm text-cz-secondary">{m.body}</p>
            {m.evidenceIds.length > 0 && (
              <button
                type="button"
                className="cz-link text-left text-sm"
                onClick={() => onOpenEvidence(m.evidenceIds)}
              >
                {m.evidenceLinkLabel ?? "See evidence"}
              </button>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}

function toneClass(tone: KeyMomentView["tone"]) {
  switch (tone) {
    case "simulated":
      return "border-[rgba(183,148,246,.4)] bg-[rgba(183,148,246,.06)]";
    case "rejected":
      return "border-[rgba(255,92,108,.45)] bg-[rgba(255,92,108,.06)]";
    case "clock":
      return "border-[rgba(255,122,69,.45)] bg-[rgba(255,122,69,.06)]";
    default:
      return "border-[#1F2737] bg-[rgba(10,14,22,.6)]";
  }
}

function MomentIcon({ tone }: { tone: KeyMomentView["tone"] }) {
  const box =
    tone === "rejected"
      ? "border-[rgba(255,92,108,.45)] bg-[rgba(255,92,108,.14)] text-cz-rose"
      : tone === "simulated"
        ? "border-[rgba(183,148,246,.45)] bg-[rgba(183,148,246,.14)] text-cz-simulated"
        : tone === "clock"
          ? "border-[rgba(255,122,69,.5)] bg-[rgba(255,122,69,.14)] text-[#FFB08F]"
          : "border-[rgba(122,162,255,.35)] bg-[rgba(122,162,255,.12)] text-cz-agent";
  return (
    <span
      className={`flex h-9 w-9 flex-none items-center justify-center rounded-[10px] border ${box}`}
      aria-hidden
    >
      <CircleDot className="h-4 w-4" strokeWidth={1.75} />
    </span>
  );
}