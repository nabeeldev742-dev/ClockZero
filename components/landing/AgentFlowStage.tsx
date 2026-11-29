"use client";

import { AgentFlowLandingSvg } from "@/components/agents/AgentFlowLandingSvg";

export function AgentFlowStage() {
  return (
    <div className="cz-glass overflow-hidden bg-[radial-gradient(90%_70%_at_45%_55%,rgba(122,162,255,.09),rgba(255,255,255,.02)_70%)] p-2">
      <h3 className="sr-only">How a run unfolds</h3>
      <AgentFlowLandingSvg />
      <div className="flex flex-wrap items-center gap-6 px-4 py-3 text-sm text-cz-secondary">
        <Legend color="#C7D6FF" label="Evidence moving between agents" />
        <Legend color="#FF5C6C" label="Rejected work flying back" />
        <Legend color="#FF7A45" label="Deterministic law, never the model" square />
      </div>
    </div>
  );
}

function Legend({
  color,
  label,
  square,
}: {
  color: string;
  label: string;
  square?: boolean;
}) {
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden
        className={square ? "h-2.5 w-2.5 rounded-sm" : "h-2.5 w-2.5 rounded-full"}
        style={{ background: color }}
      />
      {label}
    </span>
  );
}
