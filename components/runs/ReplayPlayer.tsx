"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  filterReplayPayload,
  replayGapDelayMs,
} from "@/lib/shared/replay-filter";
import type { ReplayRecording } from "@/lib/shared/replay-types";

import {
  REPLAY_SPEEDS,
  ReplayControls,
} from "@/components/room/ReplayControls";

import { InvestigationView } from "./InvestigationView";

export function ReplayPlayer({
  scenario,
  recording,
}: {
  scenario: string;
  recording: ReplayRecording;
}) {
  const [index, setIndex] = useState(-1);
  const [speed, setSpeed] = useState<(typeof REPLAY_SPEEDS)[number]>(1);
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
