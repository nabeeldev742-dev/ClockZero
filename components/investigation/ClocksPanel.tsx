"use client";

import { useState } from "react";

import type { ApiRunSummary, DecisionView } from "@/lib/shared/ui-types";

import { Badge } from "./Badge";

type Props = {
  runId: string;
  clocks: ApiRunSummary["clocks"];
  decisions: DecisionView[];
  reportableReleases: string[];
  interaction?: "live" | "replay";
  onConfirm?: () => void;
};

function fmtUtcLocal(iso: string) {
  const d = new Date(iso);
  return {
    utc: `${d.toISOString().replace("T", " ").slice(0, 19)} UTC`,
    local: d.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
  };
}

function DeadlineTimes({ iso }: { iso: string }) {
  const { utc, local } = fmtUtcLocal(iso);
  return (
    <>
      <span className="block font-mono text-xs">{utc}</span>
      <span className="block text-xs">Local: {local}</span>
    </>
  );
}

function countdownLabel(targetIso: string) {
  const ms = new Date(targetIso).getTime() - Date.now();
  if (ms <= 0) return "Due now or overdue";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h}h ${m}m remaining`;
}

export function ClocksPanel({
  runId,
  clocks,
  decisions,
  reportableReleases,
  interaction = "live",
  onConfirm,
}: Props) {
  const [awarenessName, setAwarenessName] = useState("");
  const [fixName, setFixName] = useState("");
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);

  const submitConfirm = async (
    field: "awareness" | "fix_available",
    name: string,
    at: string,
  ) => {
    if (interaction === "replay") {
      setConfirmMsg(
        `${field} confirmed locally (replay only — not saved to the server).`,
      );
      return;
    }
    const res = await fetch(`/api/runs/${runId}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ field, at, confirmedBy: name }),
    });
    if (res.ok) {
      setConfirmMsg(`${field} confirmed`);
      onConfirm?.();
    }
  };

  return (
    <section aria-label="Clocks and decisions">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
        Clocks &amp; decisions
      </h2>

      {!clocks ? (
        <p className="text-sm text-neutral-600">No CRA clock until a reportable release appears.</p>
      ) : (
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="font-medium">Awareness</dt>
            <dd className="text-neutral-600 dark:text-neutral-400">
              <DeadlineTimes iso={clocks.awarenessAt} />
            </dd>
          </div>
          <div>
            <dt className="font-medium">Early warning (24 h)</dt>
            <dd>
              <DeadlineTimes iso={clocks.deadlines.earlyWarningDue} />
              <span className="mt-1 block text-neutral-600">
                {countdownLabel(clocks.deadlines.earlyWarningDue)}
              </span>
            </dd>
          </div>
          <div>
            <dt className="font-medium">Notification (72 h)</dt>
            <dd>
              <DeadlineTimes iso={clocks.deadlines.notificationDue} />
              <span className="mt-1 block text-neutral-600">
                {countdownLabel(clocks.deadlines.notificationDue)}
              </span>
            </dd>
          </div>
          {clocks.fixAvailableAt && (
            <div>
              <dt className="font-medium">Fix available (suggested)</dt>
              <dd>
                <DeadlineTimes iso={clocks.fixAvailableAt} />
              </dd>
              {clocks.deadlines.finalReportDue && (
                <p className="mt-2">
                  <span className="block font-medium">
                    Final report (14 days after max fix / awareness)
                  </span>
                  <span className="mt-1 block text-neutral-600 dark:text-neutral-400">
                    <DeadlineTimes iso={clocks.deadlines.finalReportDue} />
                  </span>
                </p>
              )}
            </div>
          )}

          <form
            className="space-y-2 border-t pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submitConfirm("awareness", awarenessName, clocks.awarenessAt);
            }}
          >
            <label className="block text-xs font-medium" htmlFor="awareness-name">
              Confirm awareness time
            </label>
            <input
              id="awareness-name"
              className="w-full rounded border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-blue-600"
              minLength={2}
              maxLength={60}
              required
              value={awarenessName}
              onChange={(e) => setAwarenessName(e.target.value)}
              placeholder="Your name"
            />
            <button
              type="submit"
              className="rounded bg-neutral-900 px-3 py-1.5 text-sm text-white focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-neutral-100 dark:text-neutral-900"
            >
              Confirm awareness
            </button>
          </form>

          {clocks.fixAvailableAt && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submitConfirm(
                  "fix_available",
                  fixName,
                  clocks.fixAvailableAt!,
                );
              }}
            >
              <label className="block text-xs font-medium" htmlFor="fix-name">
                Confirm fix available
              </label>
              <input
                id="fix-name"
                className="w-full rounded border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-blue-600"
                minLength={2}
                maxLength={60}
                required
                value={fixName}
                onChange={(e) => setFixName(e.target.value)}
              />
              <button
                type="submit"
                className="rounded border border-neutral-400 px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Confirm fix available
              </button>
            </form>
          )}
          {confirmMsg && (
            <p className="text-emerald-700 dark:text-emerald-300" role="status">
              {confirmMsg}
            </p>
          )}
        </dl>
      )}

      <ul className="mt-4 space-y-2 text-sm" aria-label="Decisions per release">
        {decisions.map((d) => (
          <li key={d.releaseId} className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs break-all">{d.releaseId}</span>
            <Badge
              tone={
                d.decision === "REPORTABLE_CANDIDATE"
                  ? "danger"
                  : d.decision === "NOT_REPORTABLE_CONTESTED"
                    ? "warning"
                    : "neutral"
              }
            >
              {d.decision.replace(/_/g, " ")}
            </Badge>
            {d.severeIncidentFlag && (
              <Badge tone="simulated">Severe incident (E4)</Badge>
            )}
          </li>
        ))}
      </ul>

      {reportableReleases.length > 0 && (
        <p className="mt-3 text-xs text-neutral-600">
          Fleet breakdown (SIMULATED): see FLEET evidence for{" "}
          {reportableReleases.join(", ")} in the drawer.
        </p>
      )}
    </section>
  );
}