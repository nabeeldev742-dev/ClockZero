"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

import { AgentInsightDrawer } from "@/components/investigation/AgentInsightDrawer";
import { EvidenceDrawer } from "@/components/investigation/EvidenceDrawer";
import type { AgentOrbId } from "@/lib/shared/agent-ui";
import { buildAgentInsight } from "@/lib/shared/agent-workflow";
import { ReleaseList } from "@/components/investigation/ReleaseList";
import { VerdictCard } from "@/components/investigation/VerdictCard";
import { CountUp } from "@/components/motion/CountUp";
import { AgentStage } from "@/components/room/AgentStage";
import { EventLogCollapse } from "@/components/room/EventLogCollapse";
import { KeyMoments } from "@/components/room/KeyMoments";
import { captionFromOrbStates } from "@/components/room/stage-caption";
import { ClockZeroLogo } from "@/components/ui/ClockZeroLogo";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { deriveLiveCaption } from "@/lib/shared/live-caption";
import { buildVerdictSentence } from "@/lib/shared/investigation-verdict";
import { buildReleaseListRows } from "@/lib/shared/release-plain";
import {
  buildKeyMoments,
  deriveAgentOrbStates,
  deriveNowCaption,
} from "@/lib/shared/room-view";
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
  const [logOpen, setLogOpen] = useState(false);
  const [highlightLines, setHighlightLines] = useState<[number, number] | null>(
    null,
  );
  const [selectedAgent, setSelectedAgent] = useState<AgentOrbId | null>(null);

  const agentInsight = useMemo(
    () =>
      selectedAgent
        ? buildAgentInsight(
            selectedAgent,
            data.events,
            data.claims,
            data.verdicts,
          )
        : null,
    [selectedAgent, data.events, data.claims, data.verdicts],
  );

  const states = useMemo(
    () => deriveAgentOrbStates(data.events, data.run.status),
    [data.events, data.run.status],
  );
  const agentCaption = useMemo(() => {
    const fallback = deriveNowCaption(data.events, data.claims);
    return captionFromOrbStates(states, fallback);
  }, [data.events, data.claims, states]);
  const caption = useMemo(
    () => deriveLiveCaption(data.events, data.claims, agentCaption),
    [data.events, data.claims, agentCaption],
  );
  const verdict = useMemo(
    () =>
      buildVerdictSentence(
        data.matrix,
        data.decisions,
        data.run.status,
        data.cve,
      ),
    [data.matrix, data.decisions, data.run.status, data.cve],
  );
  const releaseRows = useMemo(
    () => buildReleaseListRows(data.matrix, data.claims),
    [data.matrix, data.claims],
  );
  const moments = useMemo(
    () => buildKeyMoments(data).slice(0, 5),
    [data],
  );
  const rejections = data.events.filter(
    (e) => e.kind === "audit.verdict" && e.payload.verdict === "rejected",
  ).length;

  const openRelease = (releaseId: string) => {
    setReleaseFilter(releaseId);
    setFocusEvidence(null);
    setHighlightLines(null);
    setDrawerOpen(true);
  };

  const openEvidence = (ids: string[]) => {
    if (ids[0]) setFocusEvidence(ids[0]);
    setReleaseFilter(null);
    setDrawerOpen(true);
  };

  const titleLabel = data.repo
    ? `${data.repo.owner}/${data.repo.repo}`
    : data.scenario.replace(/-/g, " ");

  return (
    <div className="cz-room min-h-screen">
      <header className="border-b border-cz-border">
        <div className="cz-container flex flex-wrap items-center gap-x-3 gap-y-2 py-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-cz-text transition-opacity hover:opacity-90"
          >
            <ClockZeroLogo size={24} />
            <span className="font-display text-base font-semibold">
              ClockZero
            </span>
          </Link>
          <span className="text-cz-muted" aria-hidden>
            /
          </span>
          {data.repo ? (
            <a
              href={`https://github.com/${data.repo.owner}/${data.repo.repo}/tree/${data.repo.sha}`}
              className="text-cz-body font-display font-semibold text-cz-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              {titleLabel}
            </a>
          ) : (
            <span className="font-display font-semibold capitalize">
              {titleLabel}
            </span>
          )}
          <span className="cz-chip">{data.cve}</span>
          <span className="grow" />
          <div className="flex flex-wrap items-center justify-end gap-2">
            {headerExtra}
            <Link
              href={reportsHref}
              className="cz-btn-primary cz-btn-sm inline-flex shrink-0"
            >
              View reports
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main className="cz-container cz-app-main flex flex-col gap-6">
        {data.events.some(
          (e) =>
            e.kind === "run.completed" &&
            e.payload.reason === "component not present",
        ) && (
          <p className="cz-glass border-cz-success/30 p-4 text-sm text-cz-success">
            Component not present — no investigation needed.
          </p>
        )}

        {data.run.status === "paused_budget" && (
          <p
            className="cz-glass border-cz-warning/40 p-4 text-sm text-cz-warning"
            role="alert"
          >
            Live budget cap reached. Resume when budget is available or review
            partial results.
          </p>
        )}

        <div className="cz-fade-in">
          <VerdictCard
            sentence={verdict}
            runId={runId}
            clocks={data.run.clocks}
            interaction={interaction}
            onConfirm={onConfirm}
          />
        </div>

        <div className="cz-fade-in" style={{ animationDelay: "40ms" }}>
          <AgentStage
            states={states}
            claims={data.claims}
            events={data.events}
            caption={caption}
            rejections={rejections}
            selectedAgent={selectedAgent}
            onSelectAgent={(id) => {
              setSelectedAgent(id);
              setDrawerOpen(false);
            }}
          />
        </div>

        <ReleaseList rows={releaseRows} onSelect={openRelease} />

        <section aria-label="What happened" className="cz-glass p-6">
          <KeyMoments
            moments={moments}
            totalEvents={data.events.length}
            onOpenEvidence={openEvidence}
            onExpandLog={() => setLogOpen(true)}
          />
        </section>

        <EventLogCollapse
          data={data}
          open={logOpen}
          onEvidenceClick={(id) => {
            const ev = data.evidence.find((e) => e.id === id);
            const lines = ev?.location?.lines as [number, number] | undefined;
            setHighlightLines(lines ?? null);
            setFocusEvidence(id);
            setDrawerOpen(true);
          }}
        />
      </main>

      <div className="cz-container border-t border-cz-border py-3 text-xs text-cz-muted">
        <span className="cz-tabular">
          {interaction === "replay" ? "Replay" : data.mode} ·{" "}
          <CountUp value={data.run.spendUsd} prefix="$" decimals={4} />
        </span>
      </div>
      <SiteFooter />

      <EvidenceDrawer
        open={drawerOpen}
        evidence={data.evidence}
        focusId={focusEvidence}
        releaseFilter={focusEvidence ? null : releaseFilter}
        highlightLines={highlightLines}
        onClose={() => {
          setDrawerOpen(false);
          setFocusEvidence(null);
          setReleaseFilter(null);
          setHighlightLines(null);
        }}
      />

      <AgentInsightDrawer
        open={selectedAgent !== null}
        agent={selectedAgent}
        insight={agentInsight}
        onClose={() => setSelectedAgent(null)}
      />
    </div>
  );
}

export function InvestigationBusyIcon() {
  return (
    <Loader2
      className="h-4 w-4 animate-spin"
      strokeWidth={1.75}
      aria-hidden
    />
  );
}