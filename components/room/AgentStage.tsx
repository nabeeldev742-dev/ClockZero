"use client";

import { AgentOrb } from "@/components/agents/AgentOrb";
import type { AgentOrbId, AgentOrbState } from "@/lib/shared/agent-ui";
import { countVerifiedClaims } from "@/lib/shared/room-view";
import type { ClaimView } from "@/lib/shared/ui-types";

const ROW: { id: AgentOrbId; label: string; sub?: string }[] = [
  { id: "coordinator", label: "Coordinator", sub: "plans · re-plans" },
  { id: "intel", label: "Intel", sub: "OSV · KEV · EPSS" },
  { id: "investigator", label: "Investigator", sub: "code quotes" },
  { id: "verifier", label: "Verifier", sub: "fix · rescan" },
  { id: "reporting", label: "Reporting", sub: "24 h · 72 h drafts" },
];

type Props = {
  states: Record<AgentOrbId, AgentOrbState>;
  claims: ClaimView[];
  caption: string;
  rejections: number;
};

export function AgentStage({ states, claims, caption, rejections }: Props) {
  const verified = countVerifiedClaims(claims);

  return (
    <section
      aria-label="Agent stage"
      className="cz-panel-room flex flex-col overflow-hidden bg-[radial-gradient(80%_90%_at_55%_45%,rgba(122,162,255,.09),rgba(17,22,33,.72)_70%)]"
    >
      <div className="relative min-h-[220px] px-4 py-6">
        <div className="absolute left-[38%] top-3">
          <AgentOrb agent="auditor" state={states.auditor} size="sm" />
          <p className="mt-1 font-display text-sm font-semibold text-cz-rose">
            Auditor
          </p>
          <p className="font-mono text-xs text-cz-muted">
            {rejections > 0
              ? `${rejections} sent back · ${verified} verified`
              : `${verified} verified`}
          </p>
        </div>
        <div className="mt-16 flex flex-wrap items-end justify-between gap-3 sm:gap-2">
          {ROW.map((a) => (
            <div key={a.id} className="flex flex-col items-center gap-1">
              <AgentOrb
                agent={a.id}
                state={states[a.id]}
                size="sm"
                showHalo={states[a.id] !== "waiting"}
              />
              <span className="font-display text-xs font-semibold text-cz-secondary sm:text-sm">
                {a.label}
              </span>
              {a.sub && (
                <span className="hidden text-center text-[11px] text-cz-muted sm:block">
                  {a.sub}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      <MotionBar caption={caption} active={states.verifier === "working"} />
    </section>
  );
}

function MotionBar({
  caption,
  active,
}: {
  caption: string;
  active: boolean;
}) {
  return (
    <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-[#1A2130] px-[22px] py-4">
      {active && (
        <span
          aria-hidden
          className="h-2 w-2 rounded-full bg-cz-agent shadow-[0_0_10px_#7AA2FF]"
        />
      )}
      <p className="text-sm text-cz-secondary">{caption}</p>
    </div>
  );
}