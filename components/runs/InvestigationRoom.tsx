"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  ClocksPanel,
  EvidenceDrawer,
  InvestigationFooter,
  PortfolioMatrix,
  Timeline,
} from "@/components/investigation";
import {
  buildTimelineCards,
  claimsById,
  runIsActive,
} from "@/lib/shared/investigation-view";
import type { ApiEventsPayload } from "@/lib/shared/ui-types";

const POLL_MS = 1500;

export function InvestigationRoom({ runId }: { runId: string }) {
  const [data, setData] = useState<ApiEventsPayload | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [focusEvidence, setFocusEvidence] = useState<string | null>(null);
  const [releaseFilter, setReleaseFilter] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/runs/${runId}/events?after=0`);
    if (!res.ok) return;
    setData((await res.json()) as ApiEventsPayload);
  }, [runId]);

  useEffect(() => {
    let cancelled = false;
    const tick = () => {
      void (async () => {
        const res = await fetch(`/api/runs/${runId}/events?after=0`);
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as ApiEventsPayload;
        setData(json);
        const failed = json.events.find((e) => e.kind === "step.failed");
        if (failed) {
          setStepError(
            String((failed.payload as { message?: string }).message ?? "Step failed"),
          );
        }
      })();
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [runId, retryToken]);

  useEffect(() => {
    let cancelled = false;

    const drive = async () => {
      while (!cancelled) {
        if (document.visibilityState === "hidden") {
          await sleep(POLL_MS);
          continue;
        }
        const snap = await fetch(`/api/runs/${runId}/events?after=0`);
        if (!snap.ok) break;
        const json = (await snap.json()) as ApiEventsPayload;
        setData(json);
        if (!runIsActive(json.run.status)) break;
        const res = await fetch(`/api/runs/${runId}/step`, { method: "POST" });
        const body = (await res.json()) as { busy?: boolean };
        if (body.busy) await sleep(POLL_MS);
        else await sleep(400);
      }
    };
    void drive();
    return () => {
      cancelled = true;
    };
  }, [runId, retryToken]);

  if (!data) {
    return <p className="p-8 text-sm">Loading investigation…</p>;
  }

  const cards = buildTimelineCards(data.events, data.claims, data.run.status);
  const claimsMap = claimsById(data.claims);
  const reportable = data.decisions
    .filter((d) => d.decision === "REPORTABLE_CANDIDATE")
    .map((d) => d.releaseId);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Investigation room</h1>
          <p className="text-sm text-neutral-600">
            {data.scenario} · {data.cve} · Status:{" "}
            <strong>{data.run.status.replace(/_/g, " ")}</strong>
          </p>
        </div>
        <Link
          href={`/runs/${runId}/reports`}
          className="rounded border px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          View reports →
        </Link>
      </header>

      {data.run.status === "paused_budget" && (
        <p className="mb-4 rounded border border-amber-500 bg-amber-50 p-3 text-sm dark:bg-amber-950/40" role="alert">
          Live budget cap reached. Resume when budget is available or review partial results.
        </p>
      )}

      {stepError && (
        <StepErrorBanner
          message={stepError}
          onRetry={() => {
            setStepError(null);
            setRetryToken((t) => t + 1);
          }}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-3">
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
            onConfirm={() => void refresh()}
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

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function StepErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded border border-red-500 bg-red-50 p-3 text-sm dark:bg-red-950/30">
      <span>Step failed: {message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="rounded border border-red-700 px-2 py-1 font-medium focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        Retry
      </button>
    </div>
  );
}
