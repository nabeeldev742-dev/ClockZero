"use client";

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
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Playback"
      onMouseEnter={() => onPauseChange(Date.now() + 60_000)}
      onMouseLeave={() => onPauseChange(null)}
    >
      <button
        type="button"
        className="cz-ctl"
        onClick={onToggle}
        disabled={complete}
        aria-label={playing ? "Pause" : "Play"}
      >
        {playing ? "❚❚" : "▶"}
      </button>
      <button type="button" className="cz-ctl" onClick={onReset}>
        Restart
      </button>
      <button type="button" className="cz-ctl" onClick={onSkip}>
        End
      </button>
      {REPLAY_SPEEDS.map((s) => (
        <button
          key={s}
          type="button"
          className="cz-ctl"
          aria-pressed={speed === s}
          onClick={() => onSpeed(s)}
        >
          {s}×
        </button>
      ))}
      {pausedUntil !== null && (
        <span className="font-mono text-xs text-cz-muted">Timeline paused</span>
      )}
      {complete && (
        <span className="text-xs text-cz-verified">Replay complete</span>
      )}
    </div>
  );
}