"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  filterReplayPayload,
  replayGapDelayMs,
} from "@/lib/shared/replay-filter";
import type { ReplayRecording } from "@/lib/shared/replay-types";

import { InvestigationView } from "./InvestigationView";

const SPEEDS = [1, 2, 4] as const;

export function ReplayPlayer({
  scenario,
  recording,
}: {
  scenario: string;
  recording: ReplayRecording;
}) {
  const [index, setIndex] = useState(-1);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [playing, setPlaying] = useState(true);
  const [pausedUntil, setPausedUntil] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const played = useMemo(
    () => recording.events.slice(0, index + 1),
    [recording.events, index],
  );
  const complete = index >= recording.events.length - 1;
  const data = useMemo(
    () =>
      filterReplayPayload(
        played,
        recording.snapshot,
        complete,
      ),
    [played, recording.snapshot, complete],
  );

  const clearTimers = useCallback(() => {
    for (const t of timers.current) clearTimeout(t);
    timers.current = [];
  }, []);

  const schedule = useCallback(() => {
    clearTimers();
    if (!playing || pausedUntil !== null) return;
    if (complete) return;
    const next = index + 1;
    const cur = index >= 0 ? recording.events[index] : undefined;
    const nxt = recording.events[next];
    if (!nxt) return;
    const delay = nxt
      ? replayGapDelayMs(cur?.at, nxt.at, speed)
      : 0;
    const id = setTimeout(() => setIndex(next), delay);
    timers.current.push(id);
  }, [
    clearTimers,
    complete,
    index,
    pausedUntil,
    playing,
    recording.events,
    speed,
  ]);

  useEffect(() => {
    schedule();
    return clearTimers;
  }, [schedule, clearTimers]);

  const reset = () => {
    clearTimers();
    setIndex(-1);
    setPlaying(true);
    setPausedUntil(null);
  };

  const reportsHref = complete
    ? `/replay/${scenario}/reports`
    : `/replay/${scenario}/reports?through=${index + 1}`;

  return (
  <>
    <p className="mx-auto max-w-7xl min-w-0 overflow-x-hidden px-cz-4 pt-4 text-sm text-slate-400">
      <Link href="/" className="text-sky-300 underline focus-visible:ring-2 focus-visible:ring-sky-400">
        ← Landing
      </Link>
      {" · "}
      Replay — no API calls. Waiting time between steps is shortened. Confirm and
      approve actions below are stored only in this browser.
    </p>
    <InvestigationView
      data={data}
      runId={recording.sourceRunId}
      reportsHref={reportsHref}
      interaction="replay"
      headerExtra={
        <ReplayControls
          playing={playing}
          complete={complete}
          speed={speed}
          onSpeed={setSpeed}
          onToggle={() => setPlaying((p) => !p)}
          onReset={reset}
          onSkip={() => setIndex(recording.events.length - 1)}
          pausedUntil={pausedUntil}
          onPauseChange={setPausedUntil}
        />
      }
    />
  </>
  );
}

function ReplayControls({
  playing,
  complete,
  speed,
  onSpeed,
  onToggle,
  onReset,
  onSkip,
  pausedUntil,
  onPauseChange,
}: {
  playing: boolean;
  complete: boolean;
  speed: number;
  onSpeed: (s: (typeof SPEEDS)[number]) => void;
  onToggle: () => void;
  onReset: () => void;
  onSkip: () => void;
  pausedUntil: number | null;
  onPauseChange: (n: number | null) => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded border px-2 py-1 text-sm"
      aria-label="Replay transport"
      onMouseEnter={() => onPauseChange(Date.now() + 60_000)}
      onMouseLeave={() => onPauseChange(null)}
    >
      <button
        type="button"
        onClick={onToggle}
        disabled={complete}
        className="rounded border px-2 py-0.5 focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        {playing ? "Pause" : "Play"}
      </button>
      <button
        type="button"
        onClick={onReset}
        className="rounded border px-2 py-0.5 focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        Restart
      </button>
      <button
        type="button"
        onClick={onSkip}
        className="rounded border px-2 py-0.5 focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        Skip to end
      </button>
      {SPEEDS.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onSpeed(s)}
          aria-pressed={speed === s}
          className={`rounded border px-2 py-0.5 focus-visible:ring-2 focus-visible:ring-blue-600 ${
            speed === s ? "bg-neutral-200 dark:bg-neutral-700" : ""
          }`}
        >
          {s}×
        </button>
      ))}
      {pausedUntil !== null && (
        <span className="text-xs text-neutral-500">Timeline paused (hover)</span>
      )}
      {complete && <span className="text-xs text-emerald-700">Replay complete</span>}
    </div>
  );
}