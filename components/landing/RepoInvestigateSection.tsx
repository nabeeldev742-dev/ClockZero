"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const EXAMPLES = [
  {
    label: "Log4Shell vulnerable app",
    repoUrl: "https://github.com/christophetd/log4shell-vulnerable-app",
    cve: "CVE-2021-44228",
  },
  {
    label: "Spring4Shell POC",
    repoUrl: "https://github.com/reznok/Spring4Shell-POC",
    cve: "CVE-2022-22965",
  },
] as const;

type Props = {
  liveMode: boolean;
  liveRunsLeft: number | null;
};

export function RepoInvestigateSection({ liveMode, liveRunsLeft }: Props) {
  const router = useRouter();
  const [repoUrl, setRepoUrl] = useState("");
  const [cve, setCve] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (url: string, cveId: string) => {
    if (!liveMode) {
      setError("Enable LIVE_MODE on the server to run a live repo investigation.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "live", repoUrl: url, cve: cveId }),
      });
      const data = (await res.json()) as {
        runId?: string;
        cached?: boolean;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? "Could not start investigation");
        return;
      }
      if (data.runId) router.push(`/runs/${data.runId}`);
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id="github-repo"
      className="relative mx-auto max-w-[1280px] space-y-6 px-8 pb-24"
    >
      <div className="max-w-3xl space-y-3">
        <span className="cz-eyebrow">Investigate a public GitHub repository</span>
        <h2 className="font-display text-3xl font-semibold tracking-tight sm:text-[40px]">
          Point ClockZero at any public repo and a CVE.
        </h2>
        <p className="text-cz-secondary">
          Supported ecosystems: Maven/Gradle, npm (with lockfile), Python
          requirements, Go modules. Private repos, monorepos over 8&nbsp;MB of
          sources, or dependencies without exact versions surface as honest
          errors — never guessed versions.
        </p>
      </div>

      <div className="cz-panel flex flex-col gap-4 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-end">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-cz-secondary">GitHub URL</span>
            <input
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repo"
              className="h-11 rounded-[10px] border border-[#2A3446] bg-[#05070C] px-3.5 font-mono text-sm text-cz-text"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="text-cz-secondary">CVE</span>
            <input
              value={cve}
              onChange={(e) => setCve(e.target.value)}
              placeholder="CVE-2021-44228"
              className="h-11 rounded-[10px] border border-[#2A3446] bg-[#05070C] px-3.5 font-mono text-sm text-cz-text"
            />
          </label>
          <button
            type="button"
            disabled={busy || !repoUrl || !cve}
            onClick={() => void submit(repoUrl.trim(), cve.trim())}
            className="cz-btn-primary h-11 shrink-0 disabled:opacity-50"
          >
            Investigate
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.cve}
              type="button"
              className="cz-chip hover:border-[#4A5B7A]"
              onClick={() => {
                setRepoUrl(ex.repoUrl);
                setCve(ex.cve);
              }}
            >
              {ex.label}
            </button>
          ))}
        </div>

        {liveRunsLeft !== null && liveMode && (
          <p className="font-mono text-xs text-cz-muted">
            Live runs today: {liveRunsLeft} left
          </p>
        )}

        {error && (
          <p className="text-sm text-cz-rose" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}