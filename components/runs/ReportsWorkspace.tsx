"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Check,
  ClipboardList,
  FileJson,
  FileText,
  Megaphone,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { AgentOrb } from "@/components/agents/AgentOrb";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ReportsPageSkeleton } from "@/components/ui/Skeleton";
import { CountUp } from "@/components/motion/CountUp";
import { fleetEuSummary } from "@/lib/shared/fleet-display";
import { hasReportableRelease } from "@/lib/shared/investigation-view";
import {
  releaseShortLabel,
  sentenceReportSection,
} from "@/lib/shared/room-view";
import { filterReplayPayload } from "@/lib/shared/replay-filter";
import type { ReplayRecording } from "@/lib/shared/replay-types";
import { EnisaFormTab } from "@/components/runs/EnisaFormTab";
import { reportToMarkdown } from "@/lib/shared/report-text";
import type { ApiEventsPayload, ClaimView, ReportView } from "@/lib/shared/ui-types";

type Tab =
  | "early_warning"
  | "notification"
  | "user_advisory"
  | "enisa_form"
  | "csaf";

const TAB_META: Record<
  Tab,
  { label: string; Icon: typeof FileText }
> = {
  early_warning: { label: "Early warning", Icon: FileText },
  notification: { label: "Notification", Icon: Bell },
  user_advisory: { label: "User advisory", Icon: Megaphone },
  enisa_form: { label: "ENISA form", Icon: ClipboardList },
  csaf: { label: "CSAF VEX", Icon: FileJson },
};

type Props =
  | { variant: "live"; runId: string }
  | { variant: "replay"; scenario: string; through?: number };

export function ReportsWorkspace(props: Props) {
  const [data, setData] = useState<ApiEventsPayload | null>(null);
  const [recording, setRecording] = useState<ReplayRecording | null>(null);
  const [tab, setTab] = useState<Tab>("early_warning");
  const [selectedSentence, setSelectedSentence] = useState<string | null>(null);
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
          filterReplayPayload(played, rec.snapshot, through >= rec.events.length),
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

  const activeReport =
    tab === "csaf" || tab === "enisa_form"
      ? null
      : (reportByKind.get(tab) ?? null);

  const grouped = useMemo(
    () => groupSentences(activeReport, data?.claims ?? []),
    [activeReport, data?.claims],
  );

  const defaultSentenceId = useMemo(() => {
    if (!activeReport) return null;
    const first =
      grouped.finding[0] ??
      grouped.exploitation[0] ??
      grouped.impact[0] ??
      activeReport.sentences[0];
    return first?.id ?? null;
  }, [activeReport, grouped]);

  const effectiveSentence = selectedSentence ?? defaultSentenceId;

  const selected = useMemo(() => {
    if (!effectiveSentence || !activeReport) return null;
    return activeReport.sentences.find((s) => s.id === effectiveSentence) ?? null;
  }, [effectiveSentence, activeReport]);

  const proofClaims = useMemo(() => {
    if (!selected || !data) return [] as ClaimView[];
    return selected.claimIds
      .map((id) => data.claims.find((c) => c.id === id))
      .filter(Boolean) as ClaimView[];
  }, [selected, data]);

  const proofEvidence = useMemo(() => {
    if (!data) return [];
    const ids = new Set<string>();
    for (const c of proofClaims) {
      for (const e of c.evidenceIds) ids.add(e);
    }
    return data.evidence.filter((e) => ids.has(e.id));
  }, [data, proofClaims]);

  const [, setTick] = useState(0);
  useEffect(() => {
    if (!data?.run.clocks) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [data?.run.clocks]);

  if (!data) {
    return <ReportsPageSkeleton />;
  }

  const reportableReleases = data.decisions
    .filter((d) => d.decision === "REPORTABLE_CANDIDATE")
    .map((d) => d.releaseId);
  const primaryRelease = reportableReleases[0];
  const fleet = fleetEuSummary(data.evidence, reportableReleases);
  const clocks = data.run.clocks;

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

  const countdown = clocks
    ? mainCountdown(clocks.deadlines.earlyWarningDue)
    : "—";

  const reportMetaBase = {
    cve: data.cve,
    productOrRelease: primaryRelease
      ? releaseShortLabel(primaryRelease)
      : data.repo
        ? `${data.repo.owner}/${data.repo.repo}`
        : data.scenario,
    generatedAt: clocks?.awarenessAt ?? new Date().toISOString(),
  };

  const markdownForKind = (kind: ReportView["kind"]) => {
    const r = reportByKind.get(kind);
    if (!r) return "";
    return reportToMarkdown(
      r,
      {
        ...reportMetaBase,
        status: r.status,
        approver: r.status === "approved" ? approver || undefined : undefined,
        kind,
      },
      data.claims,
    );
  };

  const downloadSubmissionPack = async () => {
    let csaf: unknown;
    let evidencePack: unknown;
    if (props.variant === "live") {
      const id = props.runId;
      const [c, e] = await Promise.all([
        fetch(`/api/runs/${id}/export?type=csaf`).then((r) => r.json()),
        fetch(`/api/runs/${id}/export?type=evidence-pack`).then((r) => r.json()),
      ]);
      csaf = c;
      evidencePack = e;
    } else {
      csaf = recording?.exports?.csaf;
      evidencePack = recording?.exports?.evidencePack;
    }
    downloadBlob("submission-pack.json", {
      earlyWarning: markdownForKind("early_warning"),
      notification: markdownForKind("notification"),
      userAdvisory: markdownForKind("user_advisory"),
      csaf,
      evidencePack,
    });
  };

  return (
    <div className="cz-room min-h-screen">
      <header className="border-b border-[#161C28]">
        <div className="cz-container flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
          <Link
            href={roomHref}
            className="cz-link inline-flex shrink-0 items-center gap-1.5 text-sm"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            Investigation
          </Link>
          <span className="text-[#2A3446]" aria-hidden>
            /
          </span>
          <span className="font-display text-[17px] font-semibold">
            Regulatory drafts
          </span>
          <span className="cz-chip">{data.cve}</span>
          <span className="grow" />
          <span className="cz-chip border-[rgba(61,220,151,.35)] bg-[rgba(61,220,151,.08)] text-cz-verified">
            claims cited in drafts
          </span>
        </div>
      </header>

      <main className="cz-container cz-app-main flex flex-col gap-6">
        {(primaryRelease || fleet.hasData || reportable || clocks) && (
          <section
            aria-label="What you are filing"
            className="cz-panel-room grid gap-px sm:grid-cols-2 lg:grid-cols-4"
          >
            {primaryRelease && (
              <Kpi
                eyebrow="Affected release"
                value={releaseShortLabel(primaryRelease)}
                sub={`${reportableReleases.length} of ${data.matrix.length} releases`}
              />
            )}
            {fleet.hasData && (
              <Kpi
                eyebrow="Units in the EU"
                value={<CountUp value={fleet.total} decimals={0} />}
                sub={
                  fleet.countries.length > 0
                    ? `${fleet.countries.join(", ")} · SIMULATED fleet evidence`
                    : "SIMULATED fleet evidence"
                }
              />
            )}
            {reportable && (
              <Kpi
                eyebrow="Exploitation"
                value="Known"
                valueClass="text-[#FFB08F]"
                sub="KEV · SIMULATED where labelled"
              />
            )}
            {clocks && (
              <EarlyWarningKpi clocks={clocks} countdown={countdown} />
            )}
          </section>
        )}

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
          <section className="cz-glass relative mx-auto w-full max-w-3xl overflow-hidden lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto">
            <div
              role="tablist"
              aria-label="Report kind"
              className="flex flex-wrap gap-1.5 border-b border-[#1A2130] p-3"
            >
              {(Object.keys(TAB_META) as Tab[]).map((id) => {
                const { label, Icon } = TAB_META[id];
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    className={`inline-flex h-10 items-center gap-2 rounded-control border px-4 text-sm font-medium ${
                      tab === id
                        ? "border-cz-border bg-white/[0.06] text-white"
                        : "border-transparent text-cz-secondary"
                    }`}
                    onClick={() => setTab(id)}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden />
                    {label}
                  </button>
                );
              })}
            </div>
            {tab !== "enisa_form" && tab !== "csaf" && (
              <p className="border-b border-[#1A2130] px-4 pb-3 text-xs leading-relaxed text-cz-muted">
                Submit through ENISA&apos;s single reporting platform to your national
                CSIRT. ClockZero prepares the content; a human submits.
              </p>
            )}
            {activeReport && tab !== "csaf" && tab !== "enisa_form" && (
              <ReportTextActions
                tab={tab}
                markdown={reportToMarkdown(
                  activeReport,
                  {
                    ...reportMetaBase,
                    status: activeReport.status,
                    approver:
                      activeReport.status === "approved"
                        ? approver || undefined
                        : undefined,
                    kind: activeReport.kind,
                  },
                  data.claims,
                )}
              />
            )}
            <p
              className="pointer-events-none absolute left-1/2 top-72 -translate-x-1/2 rotate-[-14deg] font-display text-[100px] font-bold tracking-widest text-white/[0.025] sm:text-[140px]"
              aria-hidden
            >
              DRAFT
            </p>

            {tab === "enisa_form" ? (
              <EnisaFormTab data={data} reportable={reportable} />
            ) : tab === "csaf" ? (
              <div className="p-5">
                <CsafTab
                  liveRunId={props.variant === "live" ? props.runId : undefined}
                  exportJson={recording?.exports?.csaf}
                />
              </div>
            ) : !reportable && (tab === "early_warning" || tab === "notification") ? (
              <p className="p-6 text-cz-secondary">
                Not required — no actively exploited vulnerability in the portfolio.
              </p>
            ) : activeReport ? (
              <div className="relative space-y-6 p-6">
                {(["finding", "exploitation", "impact"] as const).map((sec) => (
                  <div key={sec} className="flex flex-col gap-2">
                    <span className="cz-eyebrow">
                      {sec === "finding"
                        ? "Finding"
                        : sec === "exploitation"
                          ? "Exploitation"
                          : "Impact & action"}
                    </span>
                    {grouped[sec].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={`sent flex w-full gap-3.5 rounded-xl border border-transparent p-3 text-left hover:bg-white/[0.03] ${
                          effectiveSentence === s.id
                            ? "border-[rgba(122,162,255,.4)] bg-[rgba(122,162,255,.07)]"
                            : ""
                        }`}
                        onClick={() => setSelectedSentence(s.id)}
                      >
                        <ProofDots count={s.claimIds.length} />
                        <span className="text-base leading-relaxed">{s.text}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <p className="p-6">No draft for this tab yet.</p>
            )}
          </section>

          <aside className="flex flex-col gap-5">
            <section className="cz-glass flex flex-col p-6">
              <span className="cz-eyebrow mb-3.5">Proof for the selected sentence</span>
              {tab === "enisa_form" || tab === "csaf" ? (
                <p className="text-sm text-cz-secondary">
                  Open a draft tab to inspect sentence-level evidence.
                </p>
              ) : selected ? (
                <>
                  <div className="rounded-xl border border-[rgba(122,162,255,.45)] bg-[rgba(10,14,22,.7)] p-3.5">
                    <span className="text-xs text-cz-muted">Sentence</span>
                    <p className="text-sm">{selected.text}</p>
                  </div>
                  <div className="mx-6 h-[22px] w-0.5 bg-gradient-to-b from-cz-agent to-[#2A3446]" />
                  {proofClaims.map((c) => (
                    <div key={c.id}>
                      <div className="rounded-xl border border-[#1F2737] bg-[rgba(10,14,22,.7)] p-3.5">
                        <span className="cz-chip mr-2">{c.id}</span>
                        <span className="cz-chip border-[rgba(255,122,69,.5)] text-[#FFB08F]">
                          {c.type}
                        </span>
                        {c.status === "accepted" && (
                          <span className="mt-2 flex w-fit items-center gap-2 rounded-control border border-cz-success/40 bg-cz-success/10 px-3 py-1.5 text-xs font-semibold text-cz-success">
                            <Check
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                              aria-hidden
                            />
                            Verified by Auditor
                          </span>
                        )}
                        <p className="mt-2 text-sm text-cz-secondary">{c.statement}</p>
                      </div>
                      <div className="mx-6 h-[22px] w-0.5 bg-gradient-to-b from-cz-agent to-[#2A3446]" />
                    </div>
                  ))}
                  {proofEvidence.length > 0 && (
                    <div className="rounded-xl border border-[#1F2737] bg-[#05070C] p-3.5">
                      <span className="text-xs text-cz-muted">Quoted evidence</span>
                      <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-cz-text">
                        {proofEvidence[0]?.excerpt.slice(0, 600)}
                      </pre>
                      <span className="mt-2 block font-mono text-xs text-cz-agent">
                        {proofEvidence.map((e) => e.id).join(" · ")}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-sm text-cz-muted">
                  Select a sentence to see its proof chain.
                </p>
              )}
            </section>

            <section className="cz-panel-room flex flex-col gap-3 bg-[radial-gradient(90%_60%_at_20%_0%,rgba(235,221,189,.07),rgba(17,22,33,.72)_60%)] p-5">
              <div className="flex items-center gap-3.5">
                <AgentOrb agent="human" size="sm" state="working" showHalo />
                <div>
                  <strong className="font-display text-base text-cz-ivory">
                    Human approval
                  </strong>
                  <p className="text-sm text-cz-muted">
                    Nothing is filed until you sign.
                  </p>
                </div>
              </div>
              {activeReport && (
                <form
                  className="flex flex-col gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void approve();
                  }}
                >
                  <label htmlFor="approver" className="text-sm text-cz-secondary">
                    Approve as
                  </label>
                  <input
                    id="approver"
                    required
                    minLength={2}
                    maxLength={60}
                    value={approver}
                    onChange={(e) => setApprover(e.target.value)}
                    placeholder="Your name"
                    className="h-11 rounded-[10px] border border-[#2A3446] bg-[#05070C] px-3.5 text-cz-text"
                  />
                  <button
                    type="submit"
                    className="h-11 rounded-[10px] border border-cz-ember bg-cz-ember font-semibold text-[#140804]"
                  >
                    Approve {tab.replace(/_/g, " ")}
                  </button>
                  {approveMsg && (
                    <span className="text-sm text-cz-verified" role="status">
                      {approveMsg}
                    </span>
                  )}
                </form>
              )}
              <button
                type="button"
                className="cz-btn-primary h-11 w-full text-sm"
                onClick={() => void downloadSubmissionPack()}
              >
                Download submission pack
              </button>
              <DownloadLinks
                liveRunId={props.variant === "live" ? props.runId : undefined}
                exports={recording?.exports}
              />
            </section>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function mainCountdown(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "00:00:00";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function EarlyWarningKpi({
  clocks,
  countdown,
}: {
  clocks: ApiEventsPayload["run"]["clocks"];
  countdown: string;
}) {
  const due = clocks?.deadlines.earlyWarningDue;
  return (
    <Kpi
      eyebrow="Early warning due"
      value={countdown}
      sub={new Date(due!).toLocaleDateString(undefined, {
        dateStyle: "medium",
      })}
      glow
    />
  );
}

function Kpi({
  eyebrow,
  value,
  sub,
  valueClass,
  glow,
}: {
  eyebrow: string;
  value: React.ReactNode;
  sub: string;
  valueClass?: string;
  glow?: boolean;
}) {
  return (
    <div
      className={`flex flex-col gap-1.5 border-[#1A2130] p-5 sm:border-r last:border-r-0 ${glow ? "bg-[radial-gradient(100%_120%_at_50%_0%,rgba(255,122,69,.14),transparent_70%)]" : ""}`}
    >
      <span className="cz-eyebrow">{eyebrow}</span>
      <span className={`font-display text-[26px] font-semibold tracking-tight ${valueClass ?? ""}`}>
        {value}
      </span>
      <span className="text-sm text-cz-secondary">{sub}</span>
    </div>
  );
}

function ProofDots({ count }: { count: number }) {
  return (
    <span className="flex gap-0.5 pt-2" aria-label={`${count} cited claims`}>
      {Array.from({ length: Math.max(1, count) }).map((_, i) => (
        <span key={i} className="h-1.5 w-1.5 rounded-full bg-cz-verified" />
      ))}
    </span>
  );
}

function groupSentences(
  report: ReportView | null,
  claims: ClaimView[],
): Record<"finding" | "exploitation" | "impact", ReportView["sentences"]> {
  const out = {
    finding: [] as ReportView["sentences"],
    exploitation: [] as ReportView["sentences"],
    impact: [] as ReportView["sentences"],
  };
  if (!report) return out;
  for (const s of report.sentences) {
    const sec = sentenceReportSection(s.claimIds, claims);
    out[sec].push(s);
  }
  return out;
}

function downloadBlob(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  triggerDownload(filename, blob);
}

function downloadTextFile(filename: string, content: string) {
  triggerDownload(filename, new Blob([content], { type: "text/markdown;charset=utf-8" }));
}

function triggerDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function ReportTextActions({
  tab,
  markdown,
}: {
  tab: Tab;
  markdown: string;
}) {
  const [copied, setCopied] = useState(false);
  const fname = `${tab.replace(/_/g, "-")}.md`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[#1A2130] px-4 py-3">
      <button type="button" className="cz-ctl text-sm" onClick={() => void copy()}>
        {copied ? "Copied" : "Copy text"}
      </button>
      <button
        type="button"
        className="cz-ctl text-sm"
        onClick={() => downloadTextFile(fname, markdown)}
      >
        Download .md
      </button>
    </div>
  );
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
      <div className="flex flex-wrap gap-2 text-sm">
        <a
          href={`/api/runs/${liveRunId}/export?type=csaf`}
          className="cz-ctl flex-1 text-center no-underline"
          download
        >
          CSAF VEX
        </a>
        <a
          href={`/api/runs/${liveRunId}/export?type=evidence-pack`}
          className="cz-ctl flex-1 text-center no-underline"
          download
        >
          Evidence pack
        </a>
      </div>
    );
  }
  if (!exports) return null;
  return (
    <div className="flex flex-wrap gap-2 text-sm">
      <button
        type="button"
        className="cz-ctl flex-1"
        onClick={() => downloadBlob("csaf.json", exports.csaf)}
      >
        CSAF VEX
      </button>
      <button
        type="button"
        className="cz-ctl flex-1"
        onClick={() => downloadBlob("evidence-pack.json", exports.evidencePack)}
      >
        Evidence pack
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
    <pre className="max-h-96 overflow-auto font-mono text-xs text-cz-text">
      {json ?? (
        <span className="block space-y-2 p-4">
          <span className="cz-skeleton block h-4 w-full" />
          <span className="cz-skeleton block h-4 w-11/12" />
          <span className="cz-skeleton block h-4 w-10/12" />
        </span>
      )}
    </pre>
  );
}