"use client";

import { AgentOrb } from "@/components/agents/AgentOrb";
import type { AgentOrbId } from "@/lib/shared/agent-ui";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";

const AGENTS: { id: AgentOrbId; title: string; body: string }[] = [
  {
    id: "coordinator",
    title: "Coordinator",
    body: "Plans the investigation and re-plans when the Auditor rejects work",
  },
  {
    id: "intel",
    title: "Intel",
    body: "Gathers facts: bill of materials, OSV, CISA KEV, EUVD, EPSS, fleet, incidents",
  },
  {
    id: "investigator",
    title: "Investigator",
    body: "Reads the source and build files to decide if the vulnerable code path is reachable",
  },
  {
    id: "verifier",
    title: "Verifier",
    body: "Re-checks the Investigator's verdict independently",
  },
  {
    id: "auditor",
    title: "Auditor",
    body: "Sees only claims and cited evidence — accepts, rejects or asks for more",
  },
  {
    id: "reporting",
    title: "Reporting",
    body: "Drafts the 24 h, 72 h and final reports, sentence by sentence, each linked to claims",
  },
];

const EVIDENCE = [
  ["E1", "Vulnerable component in the SBOM (per release)"],
  ["E2", "Known exploitation (CVE-level; KEV)"],
  ["E3", "Code path exposure (per release)"],
  ["E4", "Product exploitation (incident; simulated in demo)"],
] as const;

const SOURCES = [
  {
    title: "EU CRA reporting timeline",
    href: "https://digital-strategy.ec.europa.eu/en/policies/cra-reporting",
    domain: "digital-strategy.ec.europa.eu",
  },
  {
    title: "CRA penalties (Art. 64 guide)",
    href: "https://cra-guide.github.io/docs/penalties/",
    domain: "cra-guide.github.io",
  },
  {
    title: "PwC Product Security Survey 2026 (3% CRA-ready)",
    href: "https://www.pwc.de/de/pressemitteilungen/2026/nur-3-prozent-der-deutschen-industrieunternehmen-sind-vollstaendig-auf-eu-cyber-resilience-act-vorbereitet.html",
    domain: "pwc.de",
  },
];

export function AboutContent() {
  return (
    <div className="cz-shell min-h-screen">
      <SiteHeader />
      <main className="cz-container cz-section space-y-16">
        <section className="max-w-3xl space-y-4">
          <span className="cz-eyebrow">About</span>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
            An incident desk that shows its work.
          </h1>
          <p className="text-lg leading-relaxed text-cz-secondary">
            When a vulnerability in your product is actively exploited, the EU
            Cyber Resilience Act gives you 24 hours to send an early warning.
            ClockZero finds out which of your releases are affected, proves it
            with evidence, and drafts the reports for a human to approve.
          </p>
        </section>

        <section className="space-y-6">
          <h2 className="font-display text-2xl font-semibold">The six agents</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTS.map((a) => (
              <div
                key={a.id}
                className="cz-panel flex flex-col items-center gap-3 p-5 text-center"
              >
                <AgentOrb agent={a.id} size="sm" state="waiting" showHalo />
                <h3 className="font-display text-base font-semibold">
                  {a.title}
                </h3>
                <p className="text-sm text-cz-secondary">{a.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-6">
          <h2 className="font-display text-2xl font-semibold">
            Evidence levels
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {EVIDENCE.map(([level, text]) => (
              <div
                key={level}
                className="cz-panel flex gap-3 p-4"
              >
                <span className="cz-chip font-mono">{level}</span>
                <p className="text-sm text-cz-secondary">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold">
            Safety and honesty
          </h2>
          <ul className="list-inside list-disc space-y-2 text-sm text-cz-secondary">
            <li>Live-mode switch</li>
            <li>Per-visitor daily limit and spend caps</li>
            <li>Hash-chained event log</li>
            <li>SIMULATED labels on fictional data</li>
            <li>
              &quot;Absence not proven&quot; when the bill of materials is
              incomplete
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold">Limits</h2>
          <p className="text-sm leading-relaxed text-cz-secondary">
            Public GitHub repositories; Maven, Gradle, npm, PyPI and Go build
            files; exploitability that depends on deployment (for example WAR on
            Tomcat) cannot always be proven from code — that is why a human
            approves.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold">Sources</h2>
          <ul className="grid gap-3 sm:grid-cols-1">
            {SOURCES.map((s) => (
              <li key={s.href}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cz-panel flex flex-col gap-1 p-4 no-underline hover:border-[#3A4862]"
                >
                  <span className="font-medium text-cz-text">{s.title}</span>
                  <span className="font-mono text-xs text-cz-muted">
                    {s.domain}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}