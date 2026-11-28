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
    <div className="mx-auto max-w-7xl min-w-0 overflow-x-hidden px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Investigation room</h1>
          <p className="text-sm text-neutral-600">
            {data.scenario} · {data.cve} · Status:{" "}
            <strong>{data.run.status.replace(/_/g, " ")}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {headerExtra}
          <Link
            href={reportsHref}
            className="rounded border px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            View reports →
          </Link>
        </div>
      </header>

      {data.run.status === "paused_budget" && (
        <p
          className="mb-4 rounded border border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-950/40"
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