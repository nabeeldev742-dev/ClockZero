"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ClockZeroLogo } from "@/components/ui/ClockZeroLogo";

import { DAILY_LIVE_RUNS_PER_IP } from "@/lib/shared/live-runs";

import { AgentFlowStage } from "./AgentFlowStage";
import { HeroCountdown } from "./HeroCountdown";
import { RepoInvestigateSection } from "./RepoInvestigateSection";

type Health = { liveMode?: boolean; liveRunsLeft?: number };

export function LandingPage() {
  const router = useRouter();
  const [health, setHealth] = useState<Health | null>(null);
  const [replays, setReplays] = useState({ log4shell: false, noFalseAlarm: false });
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveMsg, setLiveMsg] = useState<string | null>(null);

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

  const startLive = async () => {
    setLiveBusy(true);
    setLiveMsg(null);
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario: "log4shell", mode: "live" }),
      });
      const data = (await res.json()) as { runId?: string; error?: { message: string } };
      if (!res.ok) {
        setLiveMsg(data.error?.message ?? "Live run unavailable");
        return;
      }
      if (data.runId) router.push(`/runs/${data.runId}`);
    } catch {
      setLiveMsg("Could not start live run");
    } finally {
      setLiveBusy(false);
    }
  };

  const liveOff = health?.liveMode !== true;

  return (
    <div className="cz-shell relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none fixed right-[6%] top-[100px] z-0 h-[780px] w-[780px] rounded-full bg-[radial-gradient(circle,rgba(255,122,69,.16)_0%,rgba(255,122,69,.04)_38%,transparent_70%)]"
      />

      <header className="relative mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-8 py-7">
        <Link href="/" className="flex items-center gap-3 text-cz-text">
          <ClockZeroLogo />
          <span className="font-display text-xl font-bold tracking-tight">
            ClockZero
          </span>
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-7 text-sm">
          <a href="#how" className="text-cz-secondary hover:text-white">
            How it works
          </a>
          <Link href="/about" className="text-cz-secondary hover:text-white">
            About
          </Link>
          <a
            href="https://github.com"
            className="text-cz-secondary hover:text-white"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>
          {health?.liveMode && health.liveRunsLeft !== undefined && (
            <span className="cz-chip font-mono text-xs text-cz-muted">
              Live runs today: {health.liveRunsLeft} left
            </span>
          )}
        </nav>
      </header>

      <section className="relative mx-auto grid max-w-[1280px] items-center gap-14 px-8 pb-10 pt-12 lg:grid-cols-2">
        <div className="flex flex-col gap-7">
          <span className="cz-eyebrow text-xs tracking-[0.14em]">
            EU Cyber Resilience Act · Art. 14 · in force since 11 Sep 2026
          </span>
          <h1 className="font-display text-4xl font-bold leading-[1.02] tracking-tight sm:text-5xl lg:text-[68px]">
            Every second counts.
            <br />
            <span className="text-cz-ember">Every claim needs proof.</span>
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-cz-secondary">
            When a vulnerability is exploited, the EU gives manufacturers 24
            hours to report it. Six AI agents read your code, check each
            other&apos;s evidence, and tell you which releases are affected —
            and what to file.
          </p>
          <div className="flex flex-col flex-wrap gap-3.5 lg:flex-row lg:flex-nowrap">
            <ReplayCta
              primary
              label="Run the Log4Shell drill"
              href="/replay/log4shell"
              ready={replays.log4shell}
            />
            <ReplayCta
              label="Run a non-exploited alert"
              href="/replay/no-false-alarm"
              ready={replays.noFalseAlarm}
            />
            <button
              type="button"
              disabled={liveOff || liveBusy}
              onClick={() => void startLive()}
              className="cz-btn-ghost"
            >
              <span
                aria-hidden
                className="h-2 w-2 rounded-full bg-cz-verified shadow-[0_0_10px_#3DDC97]"
              />
              Run live
            </button>
          </div>
          <p className="font-mono text-xs text-cz-muted">
            Drill = recorded replay · no AI cost when replay file is present
          </p>
          {liveOff && (
            <p className="text-sm text-cz-muted">
              Enable LIVE_MODE on the server to run a real investigation.
            </p>
          )}
          {liveMsg && (
            <p className="text-sm text-cz-contested" role="alert">
              {liveMsg}
            </p>
          )}
        </div>
        <HeroCountdown />
      </section>

      <section
        aria-label="Key facts"
        className="relative mx-auto grid max-w-[1280px] gap-4 px-8 pb-20 sm:grid-cols-3"
      >
        {[
          ["24 h", "to send an early warning once you know a vulnerability is exploited"],
          ["€15M or 2.5%", "maximum fine, whichever is higher, for breaching the CRA"],
          ["3%", "of German industrial firms rate themselves fully CRA-ready (PwC 2026)"],
        ].map(([title, body]) => (
          <div key={title} className="cz-panel flex flex-col gap-1.5 p-6">
            <span className="font-display text-4xl font-semibold tracking-tight">
              {title}
            </span>
            <span className="text-[15px] text-cz-secondary">{body}</span>
          </div>
        ))}
      </section>

      <section
        id="how"
        className="relative mx-auto max-w-[1280px] space-y-8 px-8 pb-24"
      >
        <div className="max-w-3xl space-y-3">
          <span className="cz-eyebrow">How a run unfolds</span>
          <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-[40px]">
            Agents gather evidence. The Auditor demands proof. Code applies the
            law.
          </h2>
        </div>
        <AgentFlowStage />
      </section>

      <RepoInvestigateSection
        liveMode={health?.liveMode === true}
        liveRunsLeft={
          health?.liveRunsLeft ??
          (health?.liveMode ? DAILY_LIVE_RUNS_PER_IP : null)
        }
      />

      <footer className="relative border-t border-[#141A25] px-8 py-7 text-center text-sm text-cz-muted">
        Nordwerk Heizsysteme GmbH and all incidents are fictional and labelled
        SIMULATED. Vulnerability data is live and public. Drafts, not legal
        advice.
      </footer>
    </div>
  );
}

function ReplayCta({
  label,
  href,
  ready,
  primary,
}: {
  label: string;
  href: string;
  ready: boolean;
  primary?: boolean;
}) {
  if (!ready) {
    return (
      <span className="cz-btn-ghost opacity-80" aria-disabled>
        {label}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className={primary ? "cz-btn-primary" : "cz-btn-ghost"}
    >
      {primary && (
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <path d="M7 4.5v15l13-7.5z" fill="currentColor" />
        </svg>
      )}
      {label}
    </Link>
  );
}