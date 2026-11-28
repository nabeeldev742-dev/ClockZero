"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { Badge } from "@/components/investigation/Badge";
import { filterReplayPayload } from "@/lib/shared/replay-filter";
import type { ReplayRecording } from "@/lib/shared/replay-types";
import { hasReportableRelease } from "@/lib/shared/investigation-view";
import type { ApiEventsPayload, ReportView } from "@/lib/shared/ui-types";

type Tab = "early_warning" | "notification" | "user_advisory" | "csaf";

type Props =
  | { variant: "live"; runId: string }
  | { variant: "replay"; scenario: string; through?: number };

export function ReportsWorkspace(props: Props) {
  const [data, setData] = useState<ApiEventsPayload | null>(null);
  const [recording, setRecording] = useState<ReplayRecording | null>(null);
  const [tab, setTab] = useState<Tab>("user_advisory");
  const [hoverSentence, setHoverSentence] = useState<string | null>(null);
  const [approver, setApprover] = useState("");
  const [approveMsg, setApproveMsg] = useState<string | null>(null);

  const isReplay = props.variant === "replay";

  useEffect(() => {
    if (props.variant === "live") {
      void fetch(`/api/runs/${props.runId}/events?after=0`)
        .then((r) => r.json())
        .then((j: ApiEventsPayload) => setData(j));
      return;
    }
    void fetch(`/api/replays/${props.scenario}`)
      .then(async (r) => {
        if (!r.ok) return;
        const rec = (await r.json()) as ReplayRecording;
        setRecording(rec);
        const through = props.through ?? rec.events.length;
        const played = rec.events.slice(0, through);
        setData(
          filterReplayPayload(
            played,
            rec.snapshot,
            through >= rec.events.length,
          ),
        );
      })
      .catch(() => undefined);
  }, [props]);

  const roomHref =
    props.variant === "live"
      ? `/runs/${props.runId}`
      : `/replay/${props.scenario}`;

  const reportable = data ? hasReportableRelease(data) : false;

  const reportByKind = useMemo(() => {
    const m = new Map<string, ReportView>();
    for (const r of data?.reports ?? []) m.set(r.kind, r);
    return m;
  }, [data?.reports]);

  const highlightedClaimIds = useMemo(() => {
    if (!hoverSentence || !data) return new Set<string>();
    for (const r of data.reports) {
      const s = r.sentences.find((x) => x.id === hoverSentence);
      if (s) return new Set(s.claimIds);
    }
    return new Set<string>();
  }, [hoverSentence, data]);

  const highlightedEvidence = useMemo(() => {
    if (!data) return new Set<string>();
    const ids = new Set<string>();
    for (const c of data.claims) {
      if (highlightedClaimIds.has(c.id)) {
        for (const e of c.evidenceIds) ids.add(e);
      }
    }
    return ids;
  }, [data, highlightedClaimIds]);

  if (!data) return <p className="p-8">Loading reports…</p>;

  const activeReport =
    tab === "csaf" ? null : (reportByKind.get(tab) ?? null);

  const approve = async () => {
    if (!activeReport) return;
    if (isReplay) {
      setApproveMsg(
        `Approved locally as ${approver} (replay only — not saved to the server).`,
      );
      return;
    }
    const res = await fetch(
      `/api/runs/${(props as { runId: string }).runId}/approve`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: activeReport.id,
          approverName: approver,
        }),
      },
    );
    setApproveMsg(res.ok ? "Approved" : "Approve failed");
  };

  const exports = recording?.exports;

  return (
    <main className="mx-auto min-w-0 max-w-3xl overflow-x-hidden px-4 py-8">
      <Link
        href={roomHref}
        className="text-sm text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        ← Investigation room
      </Link>
      <h1 className="mt-4 text-2xl font-bold">CRA report drafts</h1>
      <p className="text-sm text-neutral-600">
        {data.cve} · Scenario {data.scenario}
      </p>
      {isReplay && (
        <p className="mt-2 text-sm text-neutral-600">
          Replay mode — approvals and downloads use the recorded snapshot only.
        </p>
      )}

      <div
        className="mt-6 flex flex-wrap gap-2"
        role="tablist"
        aria-label="Report kinds"
      >
        {(
          [
            ["early_warning", "Early warning"],
            ["notification", "Notification"],
            ["user_advisory", "User advisory"],
            ["csaf", "CSAF VEX JSON"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded border px-3 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-blue-600 ${
              tab === id ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40" : ""
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="relative mt-6 min-h-[200px] rounded-lg border p-4">
        {tab !== "csaf" && !reportable && (tab === "early_warning" || tab === "notification") && (
          <p className="text-neutral-700 dark:text-neutral-300">
            Not required — no actively exploited vulnerability in the portfolio.
          </p>
        )}

        {tab === "csaf" && (
          <CsafTab
            liveRunId={props.variant === "live" ? props.runId : undefined}
            exportJson={exports?.csaf}
          />
        )}

        {activeReport && (reportable || tab === "user_advisory") && (
          <>
            <p
              className="pointer-events-none absolute inset-0 flex items-center justify-center text-6xl font-bold text-neutral-200 dark:text-neutral-800"
              aria-hidden
            >
              DRAFT
            </p>
            <ul className="relative space-y-3">
              {activeReport.sentences.map((s) => (
                <li
                  key={s.id}
                  onMouseEnter={() => setHoverSentence(s.id)}
                  onMouseLeave={() => setHoverSentence(null)}
                  onFocus={() => setHoverSentence(s.id)}
                  onBlur={() => setHoverSentence(null)}
                  className="rounded border border-transparent px-2 py-1 focus-within:border-blue-500"
                  tabIndex={0}
                >
                  {s.text}
                  <span className="mt-1 block text-xs text-neutral-500">
                    Claims: {s.claimIds.join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        {tab !== "csaf" && !activeReport && (reportable || tab === "user_advisory") && (
          <p>No draft for this tab yet.</p>
        )}
      </div>

      {(highlightedClaimIds.size > 0 || highlightedEvidence.size > 0) && (
        <aside className="mt-4 rounded border p-3 text-sm" aria-live="polite">
          <p className="font-medium">Highlighted citations</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {[...highlightedClaimIds].map((id) => (
              <Badge key={id}>{id}</Badge>
            ))}
            {[...highlightedEvidence].map((id) => (
              <Badge key={id} tone="warning">
                {id}
              </Badge>
            ))}
          </div>
        </aside>
      )}

      {activeReport && (
        <form
          className="mt-6 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void approve();
          }}
        >
          <label className="sr-only" htmlFor="approver">
            Approver name
          </label>
          <input
            id="approver"
            required
            minLength={2}
            maxLength={60}
            value={approver}
            onChange={(e) => setApprover(e.target.value)}
            placeholder="Approver name"
            className="rounded border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-blue-600"
          />
          <button
            type="submit"
            className="rounded bg-neutral-900 px-3 py-1 text-sm text-white focus-visible:ring-2 focus-visible:ring-blue-600 dark:bg-neutral-100 dark:text-neutral-900"
          >
            Approve draft
          </button>
          {approveMsg && <span role="status">{approveMsg}</span>}
        </form>
      )}

      <DownloadLinks
        liveRunId={props.variant === "live" ? props.runId : undefined}
        exports={exports}
      />
    </main>
  );
}

function downloadBlob(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function DownloadLinks({
  liveRunId,
  exports,
}: {
  liveRunId?: string;
  exports?: ReplayRecording["exports"];
}) {
  if (liveRunId) {
    return (
      <div className="mt-8 flex flex-wrap gap-3 text-sm">
        <a
          href={`/api/runs/${liveRunId}/export?type=csaf`}
          className="underline focus-visible:ring-2 focus-visible:ring-blue-600"
          download
        >
          Download CSAF export
        </a>
        <a
          href={`/api/runs/${liveRunId}/export?type=evidence-pack`}
          className="underline focus-visible:ring-2 focus-visible:ring-blue-600"
          download
        >
          Download evidence pack
        </a>
      </div>
    );
  }
  if (!exports) return null;
  return (
    <div className="mt-8 flex flex-wrap gap-3 text-sm">
      <button
        type="button"
        className="underline focus-visible:ring-2 focus-visible:ring-blue-600"
        onClick={() => downloadBlob("csaf.json", exports.csaf)}
      >
        Download CSAF export
      </button>
      <button
        type="button"
        className="underline focus-visible:ring-2 focus-visible:ring-blue-600"
        onClick={() => downloadBlob("evidence-pack.json", exports.evidencePack)}
      >
        Download evidence pack
      </button>
    </div>
  );
}

function CsafTab({
  liveRunId,
  exportJson,
}: {
  liveRunId?: string;
  exportJson?: unknown;
}) {
  const [fetched, setFetched] = useState<string | null>(null);
  useEffect(() => {
    if (exportJson || !liveRunId) return;
    void fetch(`/api/runs/${liveRunId}/export?type=csaf`)
      .then((r) => r.json())
      .then((j) => setFetched(JSON.stringify(j, null, 2)));
  }, [liveRunId, exportJson]);
  const json =
    exportJson != null
      ? JSON.stringify(exportJson, null, 2)
      : fetched;
  return (
    <pre className="max-h-96 overflow-auto text-xs">
      {json ?? "Loading…"}
    </pre>
  );
}