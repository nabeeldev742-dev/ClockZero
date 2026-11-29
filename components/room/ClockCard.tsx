"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";

import { useMotionSafe } from "@/components/motion/useMotionSafe";
import type { ApiRunSummary } from "@/lib/shared/ui-types";

type Props = {
  runId: string;
  clocks: ApiRunSummary["clocks"];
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

function mainCountdown(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "00:00:00";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

export function ClockCard({
  runId,
  clocks,
  interaction = "live",
  onConfirm,
}: Props) {
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const igniteGlowFor = useRef<string | null>(null);
  const reduceMotion = useMotionSafe();
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!clocks) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [clocks]);

  const igniteKey = clocks?.awarenessAt ?? null;

  useEffect(() => {
    if (!igniteKey || reduceMotion || igniteGlowFor.current === igniteKey) return;
    igniteGlowFor.current = igniteKey;
    const el = panelRef.current;
    if (!el) return;
    gsap.fromTo(
      el,
      { boxShadow: "0 0 0 rgba(255, 122, 69, 0)" },
      {
        boxShadow: "0 0 32px rgba(255, 122, 69, 0.35)",
        duration: 0.6,
        yoyo: true,
        repeat: 1,
        clearProps: "boxShadow",
      },
    );
  }, [igniteKey, reduceMotion]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clocks) return;
    if (interaction === "replay") {
      setMsg("Awareness confirmed locally (replay only).");
      return;
    }
    const res = await fetch(`/api/runs/${runId}/confirm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        field: "awareness",
        at: clocks.awarenessAt,
        confirmedBy: name,
      }),
    });
    if (res.ok) {
      setMsg("Awareness confirmed");
      onConfirm?.();
    }
  };

  if (!clocks) {
    return (
      <section className="cz-panel-room p-6 text-sm text-cz-muted">
        No CRA clock until a reportable release appears.
      </section>
    );
  }

  const early = clocks.deadlines.earlyWarningDue;
  const { utc, local } = fmtUtcLocal(early);

  return (
    <section
      ref={panelRef}
      aria-label="CRA clock"
      className="cz-glass flex flex-col border-[rgba(255,122,69,.45)] bg-[radial-gradient(120%_70%_at_50%_0%,rgba(255,122,69,.14),rgba(17,22,33,.72)_70%)]"
    >
      <div className="flex flex-col items-center gap-1 px-6 pb-2 pt-6 text-center">
        <span className="cz-eyebrow">Early warning due in</span>
        <span className="font-display text-5xl font-semibold tabular-nums tracking-tight text-cz-text sm:text-[58px]">
          {mainCountdown(early)}
        </span>
        <span className="font-mono text-xs text-cz-secondary">
          {utc} · Local: {local}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 px-6 pb-4">
        <div className="flex min-h-[4.5rem] flex-col justify-between rounded-xl border border-[#1F2737] bg-[rgba(10,14,22,.6)] p-3">
          <span className="cz-eyebrow">Notification</span>
          <p className="mt-1.5 whitespace-nowrap font-mono text-xs sm:text-sm">
            {fmtUtcLocal(clocks.deadlines.notificationDue).utc.slice(0, 10)} · 72
            h
          </p>
        </div>
        <div className="flex min-h-[4.5rem] flex-col justify-between rounded-xl border border-[#1F2737] bg-[rgba(10,14,22,.6)] p-3">
          <span className="cz-eyebrow">Final report</span>
          <p className="mt-1.5 whitespace-nowrap font-mono text-xs sm:text-sm">
            {clocks.deadlines.finalReportDue
              ? fmtUtcLocal(clocks.deadlines.finalReportDue).utc.slice(0, 10)
              : "—"}
          </p>
        </div>
      </div>
      <form onSubmit={(e) => void submit(e)} className="space-y-2 px-6 pb-6">
        <label className="sr-only" htmlFor="awareness-name">
          Confirm awareness
        </label>
        <input
          id="awareness-name"
          className="h-11 w-full rounded-[10px] border border-[#2A3446] bg-[#05070C] px-3 text-sm text-cz-text"
          placeholder="Your name"
          minLength={2}
          maxLength={60}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="cz-ctl h-11 w-full">
          Confirm awareness time
        </button>
        {msg && (
          <p className="text-sm text-cz-verified" role="status">
            {msg}
          </p>
        )}
      </form>
    </section>
  );
}