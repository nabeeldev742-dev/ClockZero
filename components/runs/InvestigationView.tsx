"use client";

import Link from "next/link";
import { useState } from "react";

import {
  ClocksPanel,
  EvidenceDrawer,
  InvestigationFooter,
  PortfolioMatrix,
  Timeline,
} from "@/components/investigation";
import { buildTimelineCards, claimsById } from "@/lib/shared/investigation-view";
import type { ApiEventsPayload } from "@/lib/shared/ui-types";

type Props = {
  data: ApiEventsPayload;
  runId: string;
  reportsHref: string;
  interaction?: "live" | "replay";
  onConfirm?: () => void;
  headerExtra?: React.ReactNode;
};

export function InvestigationView({
  data,
  runId,
  reportsHref,
  interaction = "live",
  onConfirm,
  headerExtra,
}: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusEvidence, setFocusEvidence] = useState<string | null>(null);
  const [releaseFilter, setReleaseFilter] = useState<string | null>(null);

  const cards = buildTimelineCards(data.events, data.claims, data.run.status);
  const claimsMap = claimsById(data.claims);
  const reportable = data.decisions
    .filter((d) => d.decision === "REPORTABLE_CANDIDATE")
    .map((d) => d.releaseId);

  return (
    <div className="mx-auto max-w-7xl min-w-0 overflow-x-hidden px-cz-4 py-cz-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Investigation room</h1>
          <p className="text-sm text-slate-400">
            {data.scenario} · {data.cve} · Status:{" "}
            <strong>{data.run.status.replace(/_/g, " ")}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {headerExtra}
          <Link
            href={reportsHref}
            className="glass-panel rounded-lg px-3 py-1.5 text-sm font-medium text-slate-200 focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            View reports →
          </Link>
        </div>
      </header>

      {data.run.status === "paused_budget" && (
        <p
          className="mb-4 rounded border border-amber-400/50 bg-amber-500/10 p-3 text-sm text-amber-100"
          role="alert"
        >
          Live budget cap reached. Resume when budget is available or review partial results.
        </p>
      )}

      <div className="grid min-w-0 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <Timeline
            cards={cards}
            claims={claimsMap}
            onEvidenceClick={(id) => {
              setFocusEvidence(id);
              setDrawerOpen(true);
            }}
          />
        </div>
        <div className="lg:col-span-1">
          <PortfolioMatrix
            cells={data.matrix}
            selectedReleaseId={releaseFilter}
            onSelectRelease={(id) => {
              setReleaseFilter(id);
              setFocusEvidence(null);
              setDrawerOpen(Boolean(id));
            }}
          />
        </div>
        <div className="lg:col-span-1">
          <ClocksPanel
            runId={runId}
            clocks={data.run.clocks}
            decisions={data.decisions}
            reportableReleases={reportable}
            evidence={data.evidence}
            interaction={interaction}
            onConfirm={onConfirm}
          />
        </div>
      </div>

      <InvestigationFooter mode={data.mode} spendUsd={data.run.spendUsd} />

      <EvidenceDrawer
        open={drawerOpen}
        evidence={data.evidence}
        focusId={focusEvidence}
        releaseFilter={focusEvidence ? null : releaseFilter}
        onClose={() => {
          setDrawerOpen(false);
          setFocusEvidence(null);
          setReleaseFilter(null);
        }}
      />
    </div>
  );
}