"use client";

import { useEffect, useState } from "react";
import { PlayCircle, ScanSearch } from "lucide-react";

import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { DAILY_LIVE_RUNS_PER_IP } from "@/lib/shared/live-runs";

import { AgentFlowStage } from "./AgentFlowStage";
import { HeroCountdown } from "./HeroCountdown";
import {
  DrillsSection,
  HowItWorksSteps,
  LawInNumbers,
  WhatYouGet,
  WhyTrust,
} from "./LandingSections";
import { RepoInvestigateSection } from "./RepoInvestigateSection";

type Health = { liveMode?: boolean; liveRunsLeft?: number };

export function LandingPage() {
  const [health, setHealth] = useState<Health | null>(null);
  const [replays, setReplays] = useState({ log4shell: false, noFalseAlarm: false });

  useEffect(() => {
    void fetch("/api/health")
      .then((r) => r.json())
      .then((h: Health) => setHealth(h))
      .catch(() => setHealth({ liveMode: false }));
    void Promise.all([
      fetch("/api/replays/log4shell").then((r) => r.ok),
      fetch("/api/replays/no-false-alarm").then((r) => r.ok),
    ]).then(([a, b]) => setReplays({ log4shell: a, noFalseAlarm: b }));
  }, []);

  const scrollToId = (id: string, focusInput?: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
    if (focusInput) {
      window.setTimeout(() => {
        document.getElementById(focusInput)?.focus();
      }, 450);
    }
  };

  return (
    <div className="cz-shell overflow-hidden">
      <SiteHeader />

      <section className="cz-container grid items-center gap-10 pb-16 pt-10 lg:grid-cols-2 lg:gap-14 lg:pb-24 lg:pt-16">
        <div className="flex flex-col gap-7">
          <span className="cz-eyebrow text-xs tracking-[0.14em]">
            EU CYBER RESILIENCE ACT · ART. 14 · REPORTING OBLIGATIONS FROM 11 SEP
            2026
          </span>
          <h1 className="cz-h1 text-cz-text">
            Every second counts.
            <br />
            <span className="text-cz-accent">Every claim needs proof.</span>
          </h1>
          <p className="cz-prose text-cz-body-lg text-cz-secondary">
            When a vulnerability is exploited, the EU gives manufacturers 24
            hours to report it. Six AI agents read your code, check each
            other&apos;s evidence, and tell you which releases are affected —
            and what to file.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => scrollToId("github-repo", "repo-scan-url")}
              className="cz-btn-primary shrink-0 whitespace-nowrap"
            >
              <ScanSearch className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              Scan a GitHub repo
            </button>
            <button
              type="button"
              onClick={() => scrollToId("drills")}
              className="cz-btn-secondary shrink-0 whitespace-nowrap"
            >
              <PlayCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              Watch a recorded drill
            </button>
          </div>
          <p className="font-mono text-xs text-cz-muted">
            Scanning is free · AI runs only when you click Investigate
          </p>
        </div>
        <div className="flex justify-center lg:justify-end">
          <HeroCountdown />
        </div>
      </section>

      <RepoInvestigateSection
        liveMode={health?.liveMode === true}
        liveRunsLeft={
          health?.liveRunsLeft ??
          (health?.liveMode ? DAILY_LIVE_RUNS_PER_IP : null)
        }
      />

      <section id="how" className="cz-section scroll-mt-24">
        <div className="cz-container space-y-3">
          <span className="cz-eyebrow">How a run unfolds</span>
          <h2 className="cz-h2 max-w-3xl">
            Agents gather evidence. The Auditor demands proof. Code applies the
            law.
          </h2>
          <AgentFlowStage />
          <HowItWorksSteps />
        </div>
      </section>

      <WhatYouGet />
      <WhyTrust />

      <DrillsSection
        log4shellReady={replays.log4shell}
        noFalseAlarmReady={replays.noFalseAlarm}
      />

      <LawInNumbers />

      <SiteFooter />
    </div>
  );
}