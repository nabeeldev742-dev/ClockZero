"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";

import type { RepoScanFinding, RepoScanResult } from "@/lib/shared/api";

const SCAN_PROGRESS = [
  "Downloading the repository…",
  "Reading build files…",
  "Resolving dependency versions…",
  "Checking OSV and the CISA exploited list…",
] as const;

const SUGGESTED_REPOS: { label: string; repoUrl: string }[] = [
  {
    label: "Log4Shell app (Gradle)",
    repoUrl: "https://github.com/christophetd/log4shell-vulnerable-app",
  },
  {
    label: "React2Shell · Next.js 16",
    repoUrl: "https://github.com/l4rm4nd/CVE-2025-55182",
  },
  {
    label: "Struts 2 app (Maven)",
    repoUrl: "https://github.com/jrrdev/cve-2017-5638",
  },
  {
    label: "Node.js systeminformation",
    repoUrl: "https://github.com/ForbiddenProgrammer/CVE-2021-21315-PoC",
  },
  {
    label: "Spring PetClinic (real project)",
    repoUrl: "https://github.com/spring-projects/spring-petclinic/tree/d381fb6",
  },
];

function ComingSoonPill() {
  return (
    <span className="inline-flex h-5 items-center rounded-pill bg-cz-accent/15 px-2 text-[11px] font-semibold text-[#FFB291]">
      Coming soon
    </span>
  );
}

function ScanPanelFooter() {
  return (
    <div className="grid gap-2 border-t border-cz-border pt-4 text-sm text-cz-muted sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">
      <span>Public GitHub repos up to 60 MB</span>
      <span>Maven · Gradle · npm · Python · Go</span>
      <span className="inline-flex flex-wrap items-center gap-2">
        Private repos <ComingSoonPill />
      </span>
    </div>
  );
}

type Props = {
  liveMode: boolean;
  liveRunsLeft: number | null;
};

export function RepoInvestigateSection({ liveMode, liveRunsLeft }: Props) {
  const router = useRouter();
  const inputId = "repo-scan-url";
  const progressId = useId();

  const [repoUrl, setRepoUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [progressIdx, setProgressIdx] = useState(0);
  const [result, setResult] = useState<RepoScanResult | null>(null);
  const [selectedCve, setSelectedCve] = useState<string | null>(null);
  const [investBusy, setInvestBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!scanning) return;
    const id = setInterval(
      () => setProgressIdx((i) => (i + 1) % SCAN_PROGRESS.length),
      3000,
    );
    return () => clearInterval(id);
  }, [scanning]);

  const resetScan = () => {
    setResult(null);
    setSelectedCve(null);
    setError(null);
    setProgressIdx(0);
  };

  const runScan = async (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    setRepoUrl(trimmed);
    setScanning(true);
    setError(null);
    setResult(null);
    setSelectedCve(null);
    setProgressIdx(0);
    try {
      const res = await fetch("/api/repo-scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: trimmed }),
      });
      const data = (await res.json()) as RepoScanResult & {
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? "Scan failed");
        return;
      }
      setResult(data);
      setSelectedCve(data.exploited[0]?.cve ?? null);
    } catch {
      setError("Could not reach the server");
    } finally {
      setScanning(false);
    }
  };

  const investigate = async () => {
    if (!result || !selectedCve || !liveMode) return;
    setInvestBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "live",
          repoUrl: repoUrl.trim(),
          cve: selectedCve,
        }),
      });
      const data = (await res.json()) as {
        runId?: string;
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
      setInvestBusy(false);
    }
  };

  const showResults = result !== null && !scanning;

  return (
    <section
      id="github-repo"
      className="cz-section scroll-mt-24 border-t border-cz-border"
    >
      <div className="cz-container flex flex-col gap-7">
        <div className="max-w-3xl space-y-3">
          <span className="cz-eyebrow">Run live on real code</span>
          <h2 className="cz-h2">Point ClockZero at a public GitHub repo.</h2>
          <p className="cz-prose text-cz-body-lg text-cz-secondary">
            It reads the build files, resolves every dependency version and
            checks them against OSV and CISA&apos;s list of actively exploited
            vulnerabilities. Free, no AI. Then you pick one and six agents
            investigate it.
          </p>
        </div>

        <div className="cz-glass flex w-full flex-col gap-5 p-6 sm:p-7">
          {!showResults && (
            <>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <label
                  htmlFor={inputId}
                  className="flex min-w-0 flex-1 flex-col gap-2 text-sm"
                >
                  <span className="text-cz-secondary">GitHub repository</span>
                  <input
                    id={inputId}
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repo"
                    className="h-11 rounded-control border border-cz-border bg-[#05070C] px-3.5 font-mono text-sm text-cz-text"
                  />
                </label>
                <button
                  type="button"
                  disabled={scanning || !repoUrl.trim()}
                  onClick={() => void runScan(repoUrl)}
                  className="cz-btn-primary h-11 shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {scanning && (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                  )}
                  Scan repository
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-sm text-cz-muted">Suggested repos</span>
                {SUGGESTED_REPOS.map((ex) => (
                  <button
                    key={ex.repoUrl}
                    type="button"
                    className="cz-chip hover:border-cz-info/40"
                    onClick={() => {
                      // Fill only; the user starts the scan with "Scan repository".
                      setRepoUrl(ex.repoUrl);
                      document.getElementById("repo-scan-url")?.focus();
                    }}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              {scanning && (
                <p
                  id={progressId}
                  className="text-sm text-cz-secondary"
                  aria-live="polite"
                >
                  {SCAN_PROGRESS[progressIdx]}
                </p>
              )}
            </>
          )}

          {showResults && result && (
            <ScanResults
              result={result}
              selectedCve={selectedCve}
              onSelectCve={setSelectedCve}
              liveMode={liveMode}
              liveRunsLeft={liveRunsLeft}
              investBusy={investBusy}
              onInvestigate={() => void investigate()}
              onReset={() => {
                resetScan();
              }}
            />
          )}

          {error && (
            <p className="text-sm text-cz-danger" role="alert">
              {error}
            </p>
          )}

          <ScanPanelFooter />
        </div>
      </div>
    </section>
  );
}

function ScanResults({
  result,
  selectedCve,
  onSelectCve,
  liveMode,
  liveRunsLeft,
  investBusy,
  onInvestigate,
  onReset,
}: {
  result: RepoScanResult;
  selectedCve: string | null;
  onSelectCve: (cve: string) => void;
  liveMode: boolean;
  liveRunsLeft: number | null;
  investBusy: boolean;
  onInvestigate: () => void;
  onReset: () => void;
}) {
  const summary = `${result.owner}/${result.repo} @ ${result.sha.slice(0, 7)} · ${result.components} components · ${result.exploited.length} actively exploited · ${result.otherKnownCves} other known CVEs (normal patching, no 24 h clock)`;

  return (
    <div className="flex flex-col gap-5">
      <p className="font-mono text-sm text-cz-secondary">{summary}</p>
      {result.resolutionGaps > 0 && (
        <p className="text-sm text-cz-contested">
          {result.resolutionGaps} dependencies could not be resolved — a clean
          result here is not a proof.
        </p>
      )}

      {result.exploited.length === 0 ? (
        <div className="rounded-control border border-cz-verified/40 bg-cz-verified/10 p-4 text-sm text-cz-verified">
          No actively exploited vulnerabilities found. No CRA 24-hour reporting
          clock starts.
        </div>
      ) : (
        <div
          role="radiogroup"
          aria-label="Actively exploited vulnerabilities"
          className="flex flex-col gap-2"
        >
          {result.exploited.map((finding) => (
            <FindingCard
              key={finding.cve}
              finding={finding}
              permalinkBase={result.permalinkBase}
              selected={selectedCve === finding.cve}
              onSelect={() => onSelectCve(finding.cve)}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {result.exploited.length > 0 && (
          <button
            type="button"
            disabled={!liveMode || !selectedCve || investBusy}
            onClick={onInvestigate}
            className="cz-btn-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {selectedCve
              ? `Investigate ${selectedCve} with 6 agents`
              : "Investigate with 6 agents"}
          </button>
        )}
        <button type="button" className="cz-btn-ghost" onClick={onReset}>
          Scan another repo
        </button>
      </div>

      {!liveMode && result.exploited.length > 0 && (
        <p className="text-sm text-cz-secondary">
          Live investigations are switched off on this server — watch the{" "}
          <Link href="/replay/log4shell" className="cz-link">
            recorded drill
          </Link>{" "}
          instead.
        </p>
      )}

      {liveRunsLeft !== null && liveMode && (
        <p className="font-mono text-xs text-cz-muted">
          Live runs today: {liveRunsLeft} left
        </p>
      )}
    </div>
  );
}

function FindingCard({
  finding,
  permalinkBase,
  selected,
  onSelect,
}: {
  finding: RepoScanFinding;
  permalinkBase: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const packages = finding.packages.slice(0, 3);
  const more = finding.packages.length - packages.length;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`flex w-full flex-col gap-2 rounded-control border p-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-cz-agent ${
        selected
          ? "border-cz-agent/45 bg-cz-agent/10"
          : "border-cz-border bg-cz-panel/40 hover:border-cz-border-strong"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-bold text-cz-text">
          {finding.cve}
        </span>
        {finding.knownRansomware === "Known" && (
          <span className="cz-chip border-cz-danger/45 bg-cz-danger/10 text-cz-danger">
            Known ransomware use
          </span>
        )}
        {finding.kevDateAdded && (
          <span className="text-xs text-cz-muted">
            On CISA KEV since {finding.kevDateAdded}
          </span>
        )}
      </div>
      {finding.summary && (
        <p className="line-clamp-1 text-sm text-cz-secondary">
          {finding.summary}
        </p>
      )}
      <ul className="space-y-1 font-mono text-xs text-cz-muted">
        {packages.map((pkg) => (
          <li key={`${pkg.purl}-${pkg.file ?? ""}`}>
            {shortPurl(pkg.purl)}
            {pkg.file != null && (
              <>
                {" · "}
                <a
                  href={`${permalinkBase}/${pkg.file}#L${pkg.line ?? 1}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cz-link"
                  onClick={(e) => e.stopPropagation()}
                >
                  {pkg.file}:{pkg.line ?? "?"}
                </a>
              </>
            )}
          </li>
        ))}
        {more > 0 && <li>+{more} more</li>}
      </ul>
    </button>
  );
}

function shortPurl(purl: string): string {
  const at = purl.lastIndexOf("@");
  if (at < 0) return purl;
  const ver = purl.slice(at + 1);
  const path = purl.slice(0, at);
  const name = path.split("/").pop() ?? path;
  const short =
    name.includes(":") || name.includes("%")
      ? decodeURIComponent(name.split(":").pop() ?? name)
      : name.replace(/^%40/, "@");
  return `${short} ${ver}`;
}