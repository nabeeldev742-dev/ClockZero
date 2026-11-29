"use client";

import { useCallback, useEffect, useState } from "react";

import { runIsActive } from "@/lib/shared/investigation-view";
import type { ApiEventsPayload } from "@/lib/shared/ui-types";

import { InvestigationPageSkeleton } from "@/components/ui/Skeleton";

import { InvestigationView } from "./InvestigationView";

const POLL_MS = 1500;

export function InvestigationRoom({ runId }: { runId: string }) {
  const [data, setData] = useState<ApiEventsPayload | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/runs/${runId}/events?after=0`);
    if (!res.ok) return;
    try {
      setData((await res.json()) as ApiEventsPayload);
    } catch {
      /* ignore malformed body */
    }
  }, [runId]);

  const applyEvents = useCallback((json: ApiEventsPayload) => {
    setData(json);
    if (json.run.status === "failed") {
      const failed = [...json.events]
        .reverse()
        .find((e) => e.kind === "step.failed");
      if (failed) {
        setStepError(
          String(
            (failed.payload as { message?: string }).message ?? "Step failed",
          ),
        );
      }
    } else if (runIsActive(json.run.status) || json.run.status === "awaiting_approval") {
      setStepError(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const tick = () => {
      void (async () => {
        const res = await fetch(`/api/runs/${runId}/events?after=0`);
        if (!res.ok || cancelled) return;
        try {
          const json = (await res.json()) as ApiEventsPayload;
          applyEvents(json);
        } catch {
          /* ignore */
        }
      })();
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [runId, retryToken, applyEvents]);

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
        try {
          const json = (await snap.json()) as ApiEventsPayload;
          applyEvents(json);
          if (!runIsActive(json.run.status)) break;
        } catch {
          await sleep(POLL_MS);
          continue;
        }
        const res = await fetch(`/api/runs/${runId}/step`, { method: "POST" });
        let body: { busy?: boolean } = {};
        try {
          body = (await res.json()) as { busy?: boolean };
        } catch {
          await sleep(POLL_MS);
          continue;
        }
        if (body.busy) await sleep(POLL_MS);
        else await sleep(400);
      }
    };
    void drive();
    return () => {
      cancelled = true;
    };
  }, [runId, retryToken, applyEvents]);

  if (!data) {
    return <InvestigationPageSkeleton />;
  }

  return (
    <>
      {stepError && (
        <div className="mx-auto max-w-7xl px-4 pt-4">
          <StepErrorBanner
            message={stepError}
            onRetry={() => {
              setStepError(null);
              setRetryToken((t) => t + 1);
            }}
          />
        </div>
      )}
      <InvestigationView
        data={data}
        runId={runId}
        reportsHref={`/runs/${runId}/reports`}
        interaction="live"
        onConfirm={() => void refresh()}
      />
    </>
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
    <div className="cz-container pt-4">
      <div
        className="cz-glass flex flex-wrap items-center justify-between gap-3 border-cz-danger/40 p-4 text-sm"
        role="alert"
      >
        <span>Step failed. {message}</span>
        <button type="button" onClick={onRetry} className="cz-btn-primary cz-btn-sm">
          Retry
        </button>
      </div>
    </div>
  );
}