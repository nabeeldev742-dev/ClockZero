import Link from "next/link";
import {
  Check,
  Clock,
  FileCheck,
  FileJson,
  Package,
} from "lucide-react";

export function HowItWorksSteps() {
  const steps = [
    {
      n: "1 · Scan",
      body: "Build files are parsed and every dependency version resolved, then matched against OSV and the CISA list of actively exploited vulnerabilities. Free.",
    },
    {
      n: "2 · Investigate",
      body: "Six agents gather evidence. Intel collects facts, the Investigator reads the code path, the Verifier re-checks, the Auditor rejects anything not proven.",
    },
    {
      n: "3 · Approve",
      body: "Deterministic code applies the CRA decision table. Reporting drafts the 24 h, 72 h and final reports. A human approves; nothing is filed automatically.",
    },
  ];
  return (
    <div className="mt-8 grid gap-4 md:grid-cols-3">
      {steps.map((s) => (
        <div key={s.n} className="cz-panel flex flex-col gap-2 p-5">
          <span className="font-display text-sm font-semibold text-cz-ember">
            {s.n}
          </span>
          <p className="text-sm leading-relaxed text-cz-secondary">{s.body}</p>
        </div>
      ))}
    </div>
  );
}

export function WhatYouGet() {
  const items = [
    {
      icon: Clock,
      title: "Early warning (24 h)",
      body: "Draft that states which release is affected and why, every sentence linked to evidence.",
    },
    {
      icon: FileCheck,
      title: "Notification (72 h) & final report",
      body: "Follow-up drafts on the CRA timeline, with the clock computed by code.",
    },
    {
      icon: FileJson,
      title: "CSAF VEX",
      body: "Machine-readable affected / not affected status per release, for customers and authorities.",
    },
    {
      icon: Package,
      title: "Evidence pack",
      body: "Every claim, source excerpt and Auditor verdict, in a hash-chained, tamper-evident log.",
    },
  ];
  return (
    <section className="cz-section">
      <div className="cz-container space-y-8">
        <h2 className="cz-h2">What you get</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(({ icon: Icon, title, body }) => (
            <div key={title} className="cz-glass flex flex-col gap-3 p-6">
              <Icon className="h-5 w-5 text-cz-ember" aria-hidden />
              <h3 className="font-display text-[15px] font-semibold">{title}</h3>
              <p className="text-sm text-cz-secondary">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function WhyTrust() {
  const rows = [
    "Claims cite evidence a tool actually returned — never model memory.",
    "An independent Auditor checks every claim and every report sentence.",
    "The legal decision is a fixed decision table in code, not an AI opinion.",
    'Incomplete data says "absence not proven" instead of guessing.',
    "A human approves every draft; the event log is hash-chained.",
  ];
  return (
    <section className="cz-section border-t border-cz-border">
      <div className="cz-container space-y-7">
        <div className="space-y-3">
          <span className="cz-eyebrow">Why you can trust it</span>
          <h2 className="cz-h2">Proof over confidence.</h2>
        </div>
        <div className="cz-glass px-6 py-2">
          {rows.map((line, i) => (
            <div
              key={line}
              className={`flex items-center gap-3.5 py-3.5 text-[15px] text-cz-body ${
                i < rows.length - 1 ? "border-b border-white/5" : ""
              }`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-cz-verified/30 bg-cz-verified/10">
                <Check
                  className="h-4 w-4 text-cz-verified"
                  strokeWidth={2.25}
                  aria-hidden
                />
              </span>
              {line}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

type DrillProps = {
  log4shellReady: boolean;
  noFalseAlarmReady: boolean;
};

export function DrillsSection({ log4shellReady, noFalseAlarmReady }: DrillProps) {
  return (
    <section id="drills" className="cz-section scroll-mt-24">
      <div className="cz-container space-y-8">
        <h2 className="font-display text-3xl font-semibold tracking-tight">
          Watch a full investigation — free
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <DrillCard
            title="Log4Shell drill"
            body="An actively exploited CVE hits a fictional manufacturer: six releases, a customer incident mid-run, a 24-hour early warning."
            href="/replay/log4shell"
            ready={log4shellReady}
          />
          <DrillCard
            title="No false alarm"
            body="A CVE nobody is exploiting: ClockZero explains why no CRA clock starts."
            href="/replay/no-false-alarm"
            ready={noFalseAlarmReady}
          />
        </div>
      </div>
    </section>
  );
}

function DrillCard({
  title,
  body,
  href,
  ready,
}: {
  title: string;
  body: string;
  href: string;
  ready: boolean;
}) {
  return (
    <div className="cz-panel flex flex-col gap-4 p-6">
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p className="flex-1 text-sm text-cz-secondary">{body}</p>
      {ready ? (
        <Link href={href} className="cz-btn-primary w-fit">
          Play drill
        </Link>
      ) : (
        <span
          className="cz-btn-ghost w-fit opacity-60"
          aria-disabled
          title="Recording not available"
        >
          Recording not available
        </span>
      )}
    </div>
  );
}

export function LawInNumbers() {
  const stats = [
    ["24 h", "early warning after becoming aware of an actively exploited vulnerability"],
    ["72 h", "vulnerability notification with more detail"],
    ["14 days", "final report after a corrective measure is available"],
    [
      "€15M or 2.5%",
      "maximum fine, whichever is higher (Art. 64)",
    ],
  ] as const;
  return (
    <section className="cz-section border-t border-[#141A25]">
      <div className="cz-container">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map(([title, body]) => (
            <div key={title} className="cz-panel flex flex-col gap-1.5 p-6">
              <span className="font-display text-4xl font-semibold tracking-tight">
                {title}
              </span>
              <span className="text-[15px] text-cz-secondary">{body}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}