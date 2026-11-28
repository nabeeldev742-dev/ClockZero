"use client";

import { AgentOrb } from "@/components/agents/AgentOrb";
import type { AgentOrbId } from "@/lib/shared/agent-ui";

const FLOW: { id: AgentOrbId; label: string; sub: string }[] = [
  { id: "coordinator", label: "Coordinator", sub: "plans · re-plans" },
  { id: "intel", label: "Intel", sub: "OSV · KEV · EPSS" },
  { id: "investigator", label: "Investigator", sub: "reading code" },
  { id: "verifier", label: "Verifier", sub: "fix · rescan" },
  { id: "reporting", label: "Reporting", sub: "24 h · 72 h drafts" },
  { id: "law", label: "The law", sub: "decision table" },
  { id: "human", label: "Human", sub: "signs the draft" },
];

export function AgentFlowStage() {
  return (
    <div className="cz-glass overflow-hidden bg-[radial-gradient(90%_70%_at_45%_55%,rgba(122,162,255,.09),rgba(255,255,255,.02)_70%)] p-2">
      <h3 className="sr-only">How a run unfolds</h3>
      <FlowRow />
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

function FlowRow() {
  return (
    <div className="overflow-x-auto px-2 pb-4 pt-2">
      <div className="flex min-w-[720px] flex-wrap items-end justify-between gap-4">
        {FLOW.map((a) => (
          <AgentOrb
            key={a.id}
            agent={a.id}
            size="sm"
            state={a.id === "investigator" ? "working" : "done"}
            label={a.label}
            showHalo={a.id !== "human"}
          />
        ))}
        <div className="w-full pt-2">
          <AgentOrb
            agent="auditor"
            size="sm"
            state="done"
            label="Auditor"
            showHalo
          />
        </div>
      </div>
    </div>
  );
}