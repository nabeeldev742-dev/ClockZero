"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Health = { liveMode?: boolean };

export function LandingPage() {
  const router = useRouter();
  const [health, setHealth] = useState<Health | null>(null);
  const [replays, setReplays] = useState<{ log4shell: boolean; noFalseAlarm: boolean }>({
    log4shell: false,
    noFalseAlarm: false,
  });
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
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
        Every second counts. Every claim needs proof.
      </h1>
      <p className="mt-4 text-lg text-neutral-700 dark:text-neutral-300">
        When a vulnerability is exploited, the EU gives manufacturers 24 hours to
        report it. ClockZero&apos;s agents investigate your code and tell you, with
        evidence, which releases are affected and what to file.
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <ReplayButton
          primary
          label="Run the Log4Shell drill"
          href="/replay/log4shell"
          ready={replays.log4shell}
        />
        <ReplayButton
          label="Run a non-exploited alert"
          href="/replay/no-false-alarm"
          ready={replays.noFalseAlarm}
        />
        <button
          type="button"
          disabled={liveOff || liveBusy}
          onClick={() => void startLive()}
          className="rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-3 text-left text-white focus-visible:ring-2 focus-visible:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-200 dark:bg-neutral-100 dark:text-neutral-900"
          aria-describedby={liveOff ? "live-off" : undefined}
        >
          Run live
          <span className="mt-1 block text-sm font-normal opacity-90">
            {liveOff
              ? "Live mode is off on this deployment"
              : "Up to 3 live runs per day per network"}
          </span>
        </button>
      </div>
      {liveOff && (
        <p id="live-off" className="mt-2 text-sm text-neutral-600">
          Enable LIVE_MODE on the server to run a real investigation.
        </p>
      )}
      {liveMsg && (
        <p className="mt-2 text-sm text-amber-800 dark:text-amber-200" role="alert">
          {liveMsg}
        </p>
      )}

      <aside className="mt-10 rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-sm dark:border-neutral-700 dark:bg-neutral-900">
        <ul className="space-y-2">
          <li>24 h early warning · 72 h notification under the EU Cyber Resilience Act</li>
          <li>Fines up to €15M or 2.5% of turnover (see About)</li>
          <li>
            Only 3% of German industrial firms rate themselves fully CRA-compliant (PwC
            2026, self-assessment of 100 firms)
          </li>
        </ul>
        <Link
          href="/about"
          className="mt-3 inline-block font-medium text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-blue-300"
        >
          Sources &amp; methodology →
        </Link>
      </aside>
    </main>
  );
}

function ReplayButton({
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
  const hint = ready
    ? "Recorded replay — no API spend"
    : "Recording coming soon — run scripts/record-replay.ts after a finished live run.";

  if (ready) {
    return (
      <Link
        href={href}
        className={`rounded-lg border px-4 py-3 text-left focus-visible:ring-2 focus-visible:ring-blue-600 ${
          primary
            ? "border-blue-700 bg-blue-50 dark:border-blue-400 dark:bg-blue-950/50"
            : "border-neutral-300 dark:border-neutral-600"
        }`}
      >
        {label}
        <span className="mt-1 block text-sm text-neutral-600 dark:text-neutral-400">
          {hint}
        </span>
      </Link>
    );
  }

  return (
    <div
      className={`rounded-lg border px-4 py-3 text-left opacity-80 ${
        primary
          ? "border-blue-700 bg-blue-50 dark:border-blue-400 dark:bg-blue-950/50"
          : "border-neutral-300 dark:border-neutral-600"
      }`}
      aria-describedby="replay-hint"
    >
      {label}
      <span
        id="replay-hint"
        className="mt-1 block text-sm text-neutral-600 dark:text-neutral-400"
      >
        {hint}
      </span>
    </div>
  );
}