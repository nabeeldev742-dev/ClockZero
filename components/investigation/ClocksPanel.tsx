"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";

import { CountUp } from "@/components/motion/CountUp";
import { CountdownRoll } from "@/components/motion/CountdownRoll";
import { useMotionSafe } from "@/components/motion/useMotionSafe";
import { fleetUnitsForReleases } from "@/lib/shared/fleet-display";
import { decisionBadgeTone } from "@/lib/shared/investigation-view";
import type { ApiRunSummary, DecisionView, EvidenceView } from "@/lib/shared/ui-types";

import { Badge } from "./Badge";

type Props = {
  runId: string;
  clocks: ApiRunSummary["clocks"];
  decisions: DecisionView[];
  reportableReleases: string[];
  evidence: EvidenceView[];
  interaction?: "live" | "replay";
  onConfirm?: () => void;
};

function fmtUtcLocal(iso: string) {
  const d = new Date(iso);
  return {
    utc: `${d.toISOString().replace("T", " ").slice(0, 19)} UTC`,
    local: d.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }),
  };
}

function DeadlineTimes({ iso }: { iso: string }) {
  const { utc, local } = fmtUtcLocal(iso);
  return (
    <>
      <span className="block font-mono text-xs text-slate-300">{utc}</span>
      <span className="block text-xs text-slate-400">Local: {local}</span>
    </>
  );
}

export function ClocksPanel({
  runId,
  clocks,
  decisions,
  reportableReleases,
  evidence,
  interaction = "live",
  onConfirm,
}: Props) {
  const [awarenessName, setAwarenessName] = useState("");
  const [fixName, setFixName] = useState("");
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const igniteGlowFor = useRef<string | null>(null);
  const reduceMotion = useMotionSafe();
  const igniteKey = clocks?.awarenessAt ?? null;

  const fleetTotal = fleetUnitsForReleases(evidence, reportableReleases);

  useEffect(() => {
    if (!igniteKey || reduceMotion || igniteGlowFor.current === igniteKey) return;
    igniteGlowFor.current = igniteKey;
    const el = panelRef.current;
    if (!el) return;
    gsap.fromTo(
      el,
      { boxShadow: "0 0 0 rgba(251, 146, 60, 0)" },
      {
        boxShadow: "0 0 32px rgba(251, 146, 60, 0.35)",
        duration: 0.6,
        ease: "power2.out",
        yoyo: true,
        repeat: 1,
        clearProps: "boxShadow",
      },
    );
  }, [igniteKey, reduceMotion]);

  useEffect(() => {
    if (!clocks) igniteGlowFor.current = null;
  }, [clocks]);

  const submitConfirm = async (
    field: "awareness" | "fix_available",
    name: string,
    at: string,
  ) => {
    if (interaction === "replay") {
      setConfirmMsg(
        `${field} confirmed locally (replay only — not saved to the server).`,
      );
      return;
    }
    const res = await fetch(`/api/runs/${runId}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ field, at, confirmedBy: name }),
    });
    if (res.ok) {
      setConfirmMsg(`${field} confirmed`);
      onConfirm?.();
    }
  };

  return (
    <section
      ref={panelRef}
      aria-label="Clocks and decisions"
      className="glass-panel p-cz-4"
    >
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">
        Clocks &amp; decisions
      </h2>

      {!clocks ? (
        <p className="text-sm text-slate-400">
          No CRA clock until a reportable release appears.
        </p>
      ) : (
        <dl className="space-y-3 text-sm text-slate-200">
          <div>
            <dt className="font-medium">Awareness</dt>
            <dd className="text-slate-400">
              <DeadlineTimes iso={clocks.awarenessAt} />
            </dd>
          </div>
          <div>
            <dt className="font-medium">Early warning (24 h)</dt>
            <dd>
              <DeadlineTimes iso={clocks.deadlines.earlyWarningDue} />
              <CountdownRoll
                targetIso={clocks.deadlines.earlyWarningDue}
                igniteKey={igniteKey}
              />
            </dd>
          </div>
          <div>
            <dt className="font-medium">Notification (72 h)</dt>
            <dd>
              <DeadlineTimes iso={clocks.deadlines.notificationDue} />
              <CountdownRoll
                targetIso={clocks.deadlines.notificationDue}
                igniteKey={igniteKey}
              />
            </dd>
          </div>
          {clocks.fixAvailableAt && (
            <div>
              <dt className="font-medium">Fix available (suggested)</dt>
              <dd>
                <DeadlineTimes iso={clocks.fixAvailableAt} />
              </dd>
              {clocks.deadlines.finalReportDue && (
                <p className="mt-2">
                  <span className="block font-medium">
                    Final report (14 days after max fix / awareness)
                  </span>
                  <span className="mt-1 block text-slate-400">
                    <DeadlineTimes iso={clocks.deadlines.finalReportDue} />
                  </span>
                </p>
              )}
            </div>
          )}

          <form
            className="space-y-2 border-t border-white/10 pt-3"
            onSubmit={(e) => {
              e.preventDefault();
              void submitConfirm("awareness", awarenessName, clocks.awarenessAt);
            }}
          >
            <label className="block text-xs font-medium" htmlFor="awareness-name">
              Confirm awareness time
            </label>
            <input
              id="awareness-name"
              className="w-full rounded border border-white/15 bg-black/20 px-2 py-1 text-sm text-slate-100 focus-visible:ring-2 focus-visible:ring-sky-400"
              minLength={2}
              maxLength={60}
              required
              value={awarenessName}
              onChange={(e) => setAwarenessName(e.target.value)}
              placeholder="Your name"
            />
            <button
              type="submit"
              className="rounded bg-sky-500/25 px-3 py-1.5 text-sm text-slate-100 focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              Confirm awareness
            </button>
          </form>

          {clocks.fixAvailableAt && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                void submitConfirm(
                  "fix_available",
                  fixName,
                  clocks.fixAvailableAt!,
                );
              }}
            >
              <label className="block text-xs font-medium" htmlFor="fix-name">
                Confirm fix available
              </label>
              <input
                id="fix-name"
                className="w-full rounded border border-white/15 bg-black/20 px-2 py-1 text-sm text-slate-100 focus-visible:ring-2 focus-visible:ring-sky-400"
                minLength={2}
                maxLength={60}
                required
                value={fixName}
                onChange={(e) => setFixName(e.target.value)}
              />
              <button
                type="submit"
                className="rounded border border-white/20 px-3 py-1.5 text-sm text-slate-200 focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                Confirm fix available
              </button>
            </form>
          )}
          {confirmMsg && (
            <p className="text-emerald-300" role="status">
              {confirmMsg}
            </p>
          )}
        </dl>
      )}

      <ul className="mt-4 space-y-2 text-sm" aria-label="Decisions per release">
        {decisions.map((d) => (
          <li key={d.releaseId} className="flex flex-wrap items-center gap-2">
            <span className="break-all font-mono text-xs text-slate-300">
              {d.releaseId}
            </span>
            <Badge tone={decisionBadgeTone(d.decision)}>
              {d.decision.replace(/_/g, " ")}
            </Badge>
            {d.severeIncidentFlag && (
              <Badge tone="simulated">Severe incident (E4)</Badge>
            )}
          </li>
        ))}
      </ul>

      {reportableReleases.length > 0 && (
        <p className="mt-3 text-xs text-slate-400">
          Fleet breakdown (SIMULATED):{" "}
          <CountUp
            value={fleetTotal}
            decimals={0}
            className="font-medium text-slate-200"
          />{" "}
          installations across reportable releases — see FLEET evidence for{" "}
          {reportableReleases.join(", ")} in the drawer.
        </p>
      )}
    </section>
  );
}