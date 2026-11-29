"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { EvidenceDrawer } from "@/components/investigation/EvidenceDrawer";
import { CountUp } from "@/components/motion/CountUp";
import { AgentStage } from "@/components/room/AgentStage";
import { ClockCard } from "@/components/room/ClockCard";
import { EventLogCollapse } from "@/components/room/EventLogCollapse";
import { KeyMoments } from "@/components/room/KeyMoments";
import { PhaseRail } from "@/components/room/PhaseRail";
import { PortfolioTiles } from "@/components/room/PortfolioTiles";
import { ClockZeroLogo } from "@/components/ui/ClockZeroLogo";
import {
  buildKeyMoments,
  buildPhaseRail,
  buildPortfolioTiles,
  deriveAgentOrbStates,
  deriveNowCaption,
} from "@/lib/shared/room-view";
import { captionFromOrbStates } from "@/components/room/stage-caption";
import { SiteFooter } from "@/components/ui/SiteFooter";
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

  const phases = useMemo(
    () => buildPhaseRail(data.events, data.claims),
    [data.events, data.claims],
  );
  const states = useMemo(
    () => deriveAgentOrbStates(data.events, data.run.status),
    [data.events, data.run.status],
  );
  const caption = useMemo(() => {
    const fallback = deriveNowCaption(data.events, data.claims);
    return captionFromOrbStates(states, fallback);
  }, [data.events, data.claims, states]);
  const tiles = useMemo(
    () => buildPortfolioTiles(data.matrix, data.decisions, data.evidence),
    [data.matrix, data.decisions, data.evidence],
  );
  const moments = useMemo(() => buildKeyMoments(data), [data]);
  const rejections = data.events.filter(
    (e) => e.kind === "audit.verdict" && e.payload.verdict === "rejected",
  ).length;

  const openEvidence = (ids: string[]) => {
    if (ids[0]) setFocusEvidence(ids[0]);
    setReleaseFilter(null);
    setDrawerOpen(true);
  };

  return (
    <div className="cz-room min-h-screen">
      <header className="border-b border-[#161C28]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-2 px-6 py-3.5 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 text-cz-text">
            <ClockZeroLogo size={26} />
            <span className="font-display text-[17px] font-bold">ClockZero</span>
          </Link>
          <span className="text-[#2A3446]" aria-hidden>
            /
          </span>
          {data.repo ? (
            <a
              href={`https://github.com/${data.repo.owner}/${data.repo.repo}/tree/${data.repo.sha}`}
              className="font-display text-[15px] font-semibold text-cz-link hover:text-cz-link-hover"
              target="_blank"
              rel="noopener noreferrer"
            >
              {data.repo.owner}/{data.repo.repo} @ {data.repo.sha.slice(0, 7)}
            </a>
          ) : (
            <span className="font-display text-[15px] font-semibold">
              {data.scenario.replace(/-/g, " ")}
            </span>
          )}
          <span className="cz-chip">{data.cve}</span>
          <span className="cz-chip border-[#33405A] bg-slate-500/10 text-[#B5C0D0]">
            {interaction === "replay" ? "REPLAY" : data.mode.toUpperCase()}
          </span>
          <span className="min-w-2 grow" />
          <div className="flex flex-wrap items-center justify-end gap-2">
            {headerExtra}
            <Link
              href={reportsHref}
              className="cz-ctl inline-flex h-9 shrink-0 items-center border-cz-ember bg-cz-ember font-semibold text-[#140804]"
            >
              View drafts →
            </Link>
          </div>
        </div>
      </header>

      <main className="cz-container flex flex-col gap-5 py-6">
        {data.events.some(
          (e) =>
            e.kind === "run.completed" &&
            e.payload.reason === "component not present",
        ) && (
          <p className="rounded-cz border border-[rgba(61,220,151,.4)] bg-[rgba(61,220,151,.08)] p-4 text-sm text-cz-verified">
            Component not present — no investigation needed.
          </p>
        )}

        {data.run.status === "paused_budget" && (
          <p
            className="rounded-cz border border-cz-contested/50 bg-cz-contested/10 p-3 text-sm text-amber-100"
            role="alert"
          >
            Live budget cap reached. Resume when budget is available or review
            partial results.
          </p>
        )}

        <PhaseRail phases={phases} />

        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
          <AgentStage
            states={states}
            claims={data.claims}
            caption={caption}
            rejections={rejections}
          />
          <ClockCard
            runId={runId}
            clocks={data.run.clocks}
            interaction={interaction}
            onConfirm={onConfirm}
          />
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <PortfolioTiles
              tiles={tiles}
              onSelect={(id) => {
                setReleaseFilter(id);
                setFocusEvidence(null);
                setHighlightLines(null);
                setDrawerOpen(true);
              }}
            />
          </div>
          <div className="lg:col-span-5">
            <KeyMoments
              moments={moments}
              totalEvents={data.events.length}
              onOpenEvidence={openEvidence}
              onExpandLog={() => setLogOpen(true)}
            />
          </div>
        </div>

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

      <div className="cz-container border-t border-[#161C28] py-3 text-xs text-cz-muted">
        <span>
          {interaction === "replay" ? "REPLAY" : data.mode.toUpperCase()} ·{" "}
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
    </div>
  );
}