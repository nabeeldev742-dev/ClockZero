import type { PortfolioTileView } from "@/lib/shared/room-view";

type Props = {
  tiles: PortfolioTileView[];
  onSelect: (releaseId: string) => void;
};

export function PortfolioTiles({ tiles, onSelect }: Props) {
  const reportable = tiles.filter((t) => t.status === "REPORTABLE").length;
  const contested = tiles.filter((t) => t.status === "CONTESTED").length;
  const clear = tiles.filter((t) => t.status === "CLEAR").length;

  return (
    <section aria-label="Portfolio" className="cz-panel-room flex flex-col gap-3.5 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-cz-text">
          Portfolio
        </h2>
        <span className="text-sm text-cz-muted">
          {reportable} reportable · {contested} contested · {clear} clear
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {tiles.map((t) => (
          <button
            key={t.releaseId}
            type="button"
            onClick={() => onSelect(t.releaseId)}
            className={`flex flex-col gap-2 rounded-[14px] border p-4 text-left transition-colors hover:border-[#3A4862] ${t.borderClass}`}
          >
            <span className="font-display text-[15px] font-semibold">
              {t.title}
            </span>
            <span
              className={`font-display text-[13px] font-semibold tracking-wide ${
                t.status === "REPORTABLE"
                  ? "text-[#FFB08F]"
                  : t.status === "CONTESTED"
                    ? "text-cz-contested"
                    : "text-cz-verified"
              }`}
            >
              {t.status === "REPORTABLE"
                ? "● REPORTABLE"
                : t.status === "CONTESTED"
                  ? "◆ CONTESTED"
                  : "✓ CLEAR"}
            </span>
            <span className="flex flex-wrap gap-1.5">
              {t.chips.map((c) => (
                <span
                  key={c.label}
                  className={`cz-chip ${
                    c.tone === "sim"
                      ? "border-[rgba(183,148,246,.45)] bg-[rgba(183,148,246,.1)] text-cz-simulated"
                      : c.tone === "hot"
                        ? "border-[rgba(255,122,69,.5)] bg-[rgba(255,122,69,.12)] text-[#FFB08F]"
                        : ""
                  }`}
                >
                  {c.label}
                </span>
              ))}
            </span>
            <span className="font-mono text-xs text-cz-muted">{t.subtitle}</span>
          </button>
        ))}
      </div>
    </section>
  );
}