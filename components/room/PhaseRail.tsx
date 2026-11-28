import type { PhaseRailItem } from "@/lib/shared/room-view";

export function PhaseRail({ phases }: { phases: PhaseRailItem[] }) {
  return (
    <nav
      aria-label="Investigation phases"
      className="cz-panel-room flex flex-wrap gap-[18px] p-[18px_22px]"
    >
      {phases.map((p) => (
        <div key={p.id} className="flex min-w-[120px] flex-1 flex-col gap-2">
          <div
            className="h-1 rounded"
            style={{ background: p.bar }}
            role="presentation"
          />
          <span
            className={`text-sm font-semibold ${p.active ? "text-cz-agent" : "text-cz-text"}`}
          >
            {p.label}
          </span>
          <span
            className={`font-mono text-xs text-cz-muted ${p.captionClass ?? ""}`}
          >
            {p.caption}
          </span>
        </div>
      ))}
    </nav>
  );
}