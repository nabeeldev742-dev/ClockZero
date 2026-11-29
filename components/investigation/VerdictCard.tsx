"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { useMotionSafe } from "@/components/motion/useMotionSafe";
import type { ApiRunSummary } from "@/lib/shared/ui-types";

type Props = {
  sentence: string;
  runId: string;
  clocks: ApiRunSummary["clocks"];
  interaction?: "live" | "replay";
  onConfirm?: () => void;
};

const COUNTDOWN_PLACEHOLDER = "00:00:00";

function formatCountdown(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return COUNTDOWN_PLACEHOLDER;
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

export function VerdictCard({
  sentence,
  runId,
  clocks,
  interaction = "live",
  onConfirm,
}: Props) {
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const reduce = useMotionSafe();

  const [, setTick] = useState(0);
  useEffect(() => {
    if (!isClient || !clocks) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [isClient, clocks]);

  const countdown =
    isClient && clocks?.deadlines.earlyWarningDue
      ? formatCountdown(clocks.deadlines.earlyWarningDue)
      : COUNTDOWN_PLACEHOLDER;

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
    setMsg(res.ok ? "Awareness time recorded." : "Could not confirm.");
    if (res.ok) onConfirm?.();
  };

  return (
    <section
      className={`cz-glass flex flex-col gap-6 p-6 md:flex-row md:items-center md:justify-between ${
        reduce ? "" : "cz-fade-in"
      }`}
      aria-label="Investigation verdict"
    >
      <p className="cz-body-lg max-w-prose text-cz-text">{sentence}</p>
      <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
        {clocks ? (
          <>
            <p className="text-sm text-cz-secondary">
              Early warning due in{" "}
              <span
                className="cz-tabular inline-block min-w-[9ch] font-mono text-lg font-semibold text-cz-ember"
                suppressHydrationWarning
              >
                {countdown}
              </span>
            </p>
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => void submit(e)}
            >
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="cz-btn-sm h-10 w-36 rounded-control border border-cz-border bg-cz-bg px-3 text-sm"
                minLength={2}
                required
              />
              <button type="submit" className="cz-btn-primary cz-btn-sm">
                Confirm awareness time
              </button>
            </form>
            {msg && (
              <span className="text-sm text-cz-success" role="status">
                {msg}
              </span>
            )}
          </>
        ) : (
          <p className="text-sm text-cz-muted">
            Regulatory clock starts when exploitation is confirmed.
          </p>
        )}
      </div>
    </section>
  );
}