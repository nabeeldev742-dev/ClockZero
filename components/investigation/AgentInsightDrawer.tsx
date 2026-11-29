"use client";

import { Check, Loader2, Undo2, X } from "lucide-react";
import { useState } from "react";

import { AGENT_WORKFLOW, type AgentInsight } from "@/lib/shared/agent-workflow";
import type { AgentOrbId } from "@/lib/shared/agent-ui";

type Props = {
  open: boolean;
  agent: AgentOrbId | null;
  insight: AgentInsight | null;
  onClose: () => void;
};

export function AgentInsightDrawer({ open, agent, insight, onClose }: Props) {
  const [techOpen, setTechOpen] = useState(false);

  if (!open || !agent || !insight) return null;

  const close = () => {
    setTechOpen(false);
    onClose();
  };

  const meta = AGENT_WORKFLOW[agent];

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]"
        aria-hidden
        onClick={close}
      />
      <aside
        className="cz-drawer fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col"
        aria-label="What this agent did"
      >
        <div className="flex items-start justify-between gap-3 border-b border-cz-border p-6">
          <div>
            <h2 className="cz-h3">{meta?.name ?? agent}</h2>
            <p className="mt-1 text-sm text-cz-secondary">{meta?.step}</p>
          </div>
          <button
            type="button"
            className="cz-ctl h-10 w-10 shrink-0 p-0"
            onClick={close}
            aria-label="Close"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
          <section>
            <h3 className="cz-caption mb-2">What it was asked</h3>
            <p className="text-sm leading-relaxed text-cz-text">
              {insight.task}
            </p>
          </section>
          {insight.tools.length > 0 && (
            <section>
              <h3 className="cz-caption mb-2">Tools used</h3>
              <ul className="list-inside list-disc space-y-1 text-sm text-cz-secondary">
                {insight.tools.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h3 className="cz-caption mb-2">Conclusions</h3>
            <ul className="space-y-3">
              {insight.claims.length === 0 && (
                <li className="text-sm text-cz-muted">
                  No claims from this agent yet.
                </li>
              )}
              {insight.claims.map((c, i) => (
                <li
                  key={`${i}-${c.text.slice(0, 24)}`}
                  className="rounded-control border border-cz-border bg-cz-surface/50 p-3"
                >
                  <p className="text-sm leading-relaxed">{c.text}</p>
                  <StatusPill status={c.status} />
                </li>
              ))}
            </ul>
          </section>
          <section>
            <button
              type="button"
              className="cz-link text-sm"
              onClick={() => setTechOpen(!techOpen)}
            >
              Technical details
            </button>
            {techOpen && (
              <p className="mt-2 font-mono text-xs leading-relaxed text-cz-muted">
                {insight.technicalIds.join(" · ") || "No ids yet."}
              </p>
            )}
          </section>
        </div>
      </aside>
    </>
  );
}

function StatusPill({
  status,
}: {
  status: "verified" | "rejected" | "pending";
}) {
  if (status === "verified") {
    return (
      <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-cz-success">
        <Check className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
        Verified
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-cz-danger">
        <Undo2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden />
        Sent back
      </span>
    );
  }
  return (
    <span className="mt-2 inline-flex items-center gap-1.5 text-xs text-cz-muted">
      <Loader2
        className="h-3.5 w-3.5 animate-spin"
        strokeWidth={1.75}
        aria-hidden
      />
      Pending review
    </span>
  );
}
