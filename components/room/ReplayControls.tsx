"use client";

import {
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from "lucide-react";

export const REPLAY_SPEEDS = [1, 2, 4] as const;

export function ReplayControls({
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
  onSpeed: (s: (typeof REPLAY_SPEEDS)[number]) => void;
  onToggle: () => void;
  onReset: () => void;
  onSkip: () => void;
  pausedUntil: number | null;
  onPauseChange: (n: number | null) => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Playback"
      onMouseEnter={() => onPauseChange(Date.now() + 60_000)}
      onMouseLeave={() => onPauseChange(null)}
    >
      <div className="flex overflow-hidden rounded-control border border-cz-border">
        <button
          type="button"
          className="cz-ctl h-10 rounded-none border-0 border-r border-cz-border"
          onClick={onToggle}
          disabled={complete}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? (
            <Pause className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          ) : (
            <Play className="h-4 w-4" strokeWidth={1.75} aria-hidden />
          )}
        </button>
        <button
          type="button"
          className="cz-ctl h-10 rounded-none border-0"
          onClick={onReset}
          aria-label="Restart"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
      <div className="flex gap-1">
        {REPLAY_SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            className="cz-ctl h-10 min-w-[2.5rem]"
            aria-pressed={speed === s}
            onClick={() => onSpeed(s)}
          >
            {s}×
          </button>
        ))}
      </div>
      <button
        type="button"
        className="cz-btn-ghost cz-btn-sm h-10 border-0 bg-transparent text-cz-secondary"
        onClick={onSkip}
      >
        <SkipForward className="h-4 w-4" strokeWidth={1.75} aria-hidden />
        Skip to end
      </button>
      <span
        className={`cz-chip ${complete ? "border-cz-success/40 text-cz-success" : ""}`}
      >
        {complete ? "Finished" : "Replaying"}
      </span>
      {pausedUntil !== null && !complete && (
        <Loader2
          className="h-4 w-4 animate-spin text-cz-muted"
          strokeWidth={1.75}
          aria-label="Paused on hover"
        />
      )}
    </div>
  );
}