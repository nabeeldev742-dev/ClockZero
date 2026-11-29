"use client";

import type { ReactNode } from "react";

import {
  AlertTriangle,
  Boxes,
  CircleDollarSign,
  Github,
  Link2,
  Lock,
  SearchX,
  UserCheck,
} from "lucide-react";

import { AgentOrb } from "@/components/agents/AgentOrb";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import type { AgentOrbId } from "@/lib/shared/agent-ui";

const AGENTS: { id: AgentOrbId; title: string; body: string }[] = [
  {
    id: "coordinator",
    title: "Coordinator",
    body: "Plans the investigation and re-plans when the Auditor rejects work.",
  },
  {
    id: "intel",
    title: "Intel",
    body: "Gathers facts: bills of materials, OSV, the CISA exploited list, EUVD, EPSS, fleet and incidents.",
  },
  {
    id: "investigator",
    title: "Investigator",
    body: "Reads the source and build files to decide whether the vulnerable code path is reachable.",
  },
  {
    id: "verifier",
    title: "Verifier",
    body: "Re-checks the verdict independently and confirms the fix.",
  },
  {
    id: "auditor",
    title: "Auditor",
    body: "Sees only claims and the evidence they cite — accepts, rejects or asks for more.",
  },
  {
    id: "reporting",
    title: "Reporting",
    body: "Drafts the 24 h, 72 h and user reports sentence by sentence, each linked to verified claims.",
  },
];

const EVIDENCE_LEVELS = [
  {
    k: "E1",
    title: "Component present",
    body: "The vulnerable library is in the release’s bill of materials",
    badgeClass:
      "border-cz-info/25 bg-cz-info/10 text-[#B6C9FF]",
    dots: ["#7AA2FF", "rgba(255,255,255,.15)", "rgba(255,255,255,.15)", "rgba(255,255,255,.15)"],
  },
  {
    k: "E2",
    title: "Actively exploited",
    body: "Listed by CISA or the EU as exploited in the wild",
    badgeClass:
      "border-cz-info/30 bg-cz-info/[0.12] text-[#C9D7FF]",
    dots: ["#7AA2FF", "#7AA2FF", "rgba(255,255,255,.15)", "rgba(255,255,255,.15)"],
  },
  {
    k: "E3",
    title: "Code path reachable",
    body: "Attacker input reaches the vulnerable code in this release",
    badgeClass:
      "border-cz-ember/30 bg-cz-ember/10 text-[#FFB291]",
    dots: ["#FF7A45", "#FF7A45", "#FF7A45", "rgba(255,255,255,.15)"],
  },
  {
    k: "E4",
    title: "Exploited in your product",
    body: "An incident shows this product being attacked",
    badgeClass:
      "border-cz-danger/35 bg-cz-danger/[0.12] text-[#FF8A96]",
    dots: ["#FF5C6C", "#FF5C6C", "#FF5C6C", "#FF5C6C"],
  },
] as const;

const SAFETY = [
  {
    icon: CircleDollarSign,
    title: "Spending is capped",
    body: "A live-mode switch, a daily limit per visitor and hard budget caps",
  },
  {
    icon: Link2,
    title: "Tamper-evident log",
    body: "Every event is hash-chained, so anyone can verify the history",
  },
  {
    icon: AlertTriangle,
    title: "Clearly labelled demo data",
    body: "Fictional company data always carries a SIMULATED label",
  },
  {
    icon: SearchX,
    title: "Never guesses",
    body: "Says “absence not proven” when a version can’t be resolved",
  },
  {
    icon: UserCheck,
    title: "A person signs off",
    body: "Nothing is sent until a human approves the draft",
  },
] as const;

const SOURCES = [
  {
    title: "EU Cyber Resilience Act — reporting obligations",
    href: "https://digital-strategy.ec.europa.eu/en/policies/cra-reporting",
    domain: "digital-strategy.ec.europa.eu",
  },
  {
    title: "CISA Known Exploited Vulnerabilities catalog",
    href: "https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
    domain: "cisa.gov",
  },
  {
    title: "OSV — open source vulnerability database",
    href: "https://osv.dev",
    domain: "osv.dev",
  },
] as const;

function ComingSoonPill() {
  return (
    <span className="inline-flex h-5 items-center rounded-pill bg-cz-accent/15 px-2 text-[11px] font-semibold text-[#FFB291]">
      Coming soon
    </span>
  );
}

function StrengthDots({ colors }: { colors: readonly string[] }) {
  return (
    <span className="flex gap-0.5" aria-hidden>
      {colors.map((color, i) => (
        <span
          key={i}
          className="h-1 w-1 rounded-full"
          style={{ backgroundColor: color }}
        />
      ))}
    </span>
  );
}

function GlassListRow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex items-center gap-4 border-b border-white/5 py-4 last:border-b-0 ${className}`}
    >
      {children}
    </div>
  );
}

export function AboutContent() {
  return (
    <div className="cz-shell min-h-screen">
      <SiteHeader />
      <main className="cz-container cz-section space-y-16">
        <section className="max-w-3xl space-y-4">
          <span className="cz-eyebrow">About</span>
          <h1 className="cz-h1">An incident desk that shows its work.</h1>
          <p className="cz-prose text-cz-body-lg text-cz-secondary">
            When a vulnerability in your product is actively exploited, the EU
            Cyber Resilience Act gives you 24 hours to send an early warning.
            ClockZero finds out which of your releases are affected, proves it
            with evidence, and drafts the reports for a human to approve.
          </p>
        </section>

        <section className="space-y-6">
          <h2 className="cz-h2">The six agents</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTS.map((a) => (
              <div
                key={a.id}
                className="cz-glass flex items-start gap-4 p-6"
              >
                <AgentOrb agent={a.id} size="sm" state="waiting" showHalo />
                <div className="min-w-0 flex flex-col gap-1.5">
                  <h3 className="font-display text-base font-semibold">
                    {a.title}
                  </h3>
                  <p className="text-sm text-cz-secondary">{a.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-wrap gap-12">
          <div className="min-w-[min(100%,420px)] flex-1 space-y-5">
            <h2 className="cz-h2">How strong is the evidence?</h2>
            <div className="cz-glass px-6 py-2">
              {EVIDENCE_LEVELS.map((level) => (
                <GlassListRow key={level.k}>
                  <span
                    className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-control border font-mono text-sm font-semibold ${level.badgeClass}`}
                  >
                    {level.k}
                    <StrengthDots colors={level.dots} />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold text-cz-text">
                      {level.title}
                    </span>
                    <span className="text-sm text-cz-secondary">
                      {level.body}
                    </span>
                  </span>
                </GlassListRow>
              ))}
            </div>
          </div>

          <div className="min-w-[min(100%,420px)] flex-1 space-y-5">
            <h2 className="cz-h2">Safety and honesty</h2>
            <div className="cz-glass px-6 py-2">
              {SAFETY.map(({ icon: Icon, title, body }) => (
                <GlassListRow key={title}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-cz-verified/30 bg-cz-verified/10">
                    <Icon
                      className="h-[18px] w-[18px] text-cz-verified"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold text-cz-text">
                      {title}
                    </span>
                    <span className="text-sm text-cz-secondary">{body}</span>
                  </span>
                </GlassListRow>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-wrap gap-12">
          <div className="min-w-[min(100%,420px)] flex-1 space-y-5">
            <h2 className="cz-h2">Works with</h2>
            <div className="cz-glass px-6 py-2">
              <GlassListRow>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-cz-info/30 bg-cz-info/10">
                  <Github
                    className="h-[18px] w-[18px] text-cz-info"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold text-cz-text">
                    Public GitHub repositories
                  </span>
                  <span className="text-sm text-cz-secondary">
                    Up to 60 MB per repository
                  </span>
                </span>
              </GlassListRow>
              <GlassListRow>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-cz-info/30 bg-cz-info/10">
                  <Boxes
                    className="h-[18px] w-[18px] text-cz-info"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold text-cz-text">
                    Maven · Gradle · npm · Python · Go
                  </span>
                  <span className="text-sm text-cz-secondary">
                    Every dependency version resolved, including transitive ones
                  </span>
                </span>
              </GlassListRow>
              <GlassListRow className="border-b-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-cz-ember/30 bg-cz-ember/10">
                  <Lock
                    className="h-[18px] w-[18px] text-cz-ember"
                    strokeWidth={1.75}
                    aria-hidden
                  />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="inline-flex flex-wrap items-center gap-2 text-[15px] font-semibold text-cz-text">
                    Private repositories <ComingSoonPill />
                  </span>
                  <span className="text-sm text-cz-secondary">
                    Secure read-only access through a GitHub App
                  </span>
                </span>
              </GlassListRow>
            </div>
          </div>

          <div className="min-w-[min(100%,420px)] flex-1 space-y-5">
            <h2 className="cz-h2">Sources</h2>
            <ul className="flex flex-col gap-3">
              {SOURCES.map((s) => (
                <li key={s.href}>
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cz-glass flex flex-col gap-1 p-5 no-underline transition-colors hover:border-white/20"
                  >
                    <span className="font-medium text-cz-text">{s.title}</span>
                    <span className="font-mono text-xs text-cz-muted">
                      {s.domain}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}