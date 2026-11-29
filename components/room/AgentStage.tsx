"use client";

import { Check, Loader2, Undo2 } from "lucide-react";

import {
  AgentFlowRoomSvg,
  anyMainOrAuditorWorking,
} from "@/components/agents/AgentFlowRoomSvg";
import type { AgentOrbId, AgentOrbState } from "@/lib/shared/agent-ui";
import {
  AGENT_WORKFLOW,
  latestSentBackReason,
  MAIN_STAGE_AGENTS,
  stateChipLabel,
} from "@/lib/shared/agent-workflow";
import { countVerifiedClaims } from "@/lib/shared/room-view";
import type { ClaimView } from "@/lib/shared/ui-types";
import type { ChainEvent } from "@/lib/shared/events";

type Props = {
  states: Record<string, AgentOrbState>;
  claims: ClaimView[];
  events: ChainEvent[];
  caption: string;
  rejections: number;
  selectedAgent?: AgentOrbId | null;
  onSelectAgent?: (id: AgentOrbId) => void;
};

const CHIP_CLASS: Record<AgentOrbState, string> = {
  waiting: "border-cz-border text-cz-muted",
  working: "border-cz-accent/50 text-cz-accent",
  done: "border-cz-success/40 text-cz-success",
  sent_back: "border-cz-danger/50 text-cz-danger",
};

export function AgentStage({
  states,
  claims,
  events,
  caption,
  rejections,
  selectedAgent,
  onSelectAgent,
}: Props) {
  const verified = countVerifiedClaims(claims);
  const auditorCaption =
    rejections > 0
      ? `${rejections} claim${rejections === 1 ? "" : "s"} sent back · ${verified} verified`
      : `${verified} verified`;

  const sentBackReason = latestSentBackReason(events);

  return (
    <section
      aria-label="Agent stage"
      className="cz-glass relative flex min-h-[420px] flex-col overflow-hidden bg-[radial-gradient(80%_90%_at_55%_45%,rgba(122,162,255,.08),rgba(17,22,33,.5)_70%)]"
    >
      {sentBackReason && (
        <p className="absolute left-6 top-4 z-10 max-w-md text-xs text-cz-danger">
          Sent back: {sentBackReason}
        </p>
      )}
      <div className="-mt-6 hidden px-1 pb-16 lg:block">
        {/* One picture: orbs are clickable, and each shows its role + state right under its name (no second row). */}
        <div className="relative aspect-[880/330] w-full">
          <AgentFlowRoomSvg
            states={states}
            rejections={rejections}
            verified={verified}
            auditorCaption={auditorCaption}
          />
          <OrbOverlay
            states={states}
            selectedAgent={selectedAgent}
            onSelectAgent={onSelectAgent}
          />
        </div>
      </div>
      <AgentMobileList
        states={states}
        selectedAgent={selectedAgent}
        onSelectAgent={onSelectAgent}
      />
      <MotionBar caption={caption} active={anyMainOrAuditorWorking(states)} />
    </section>
  );
}

/** Orb centres in the stage SVG's 880×330 viewBox (see AgentFlowRoomSvg MAIN + the Auditor group). */
const ORB_POS: Partial<
  Record<AgentOrbId, { x: number; y: number; labelY: number }>
> = {
  coordinator: { x: 70, y: 230, labelY: 282 },
  intel: { x: 250, y: 230, labelY: 282 },
  investigator: { x: 410, y: 230, labelY: 282 },
  verifier: { x: 620, y: 230, labelY: 282 },
  reporting: { x: 810, y: 230, labelY: 282 },
  auditor: { x: 470, y: 80, labelY: 0 },
};

function OrbOverlay({
  states,
  selectedAgent,
  onSelectAgent,
}: {
  states: Record<string, AgentOrbState>;
  selectedAgent?: AgentOrbId | null;
  onSelectAgent?: (id: AgentOrbId) => void;
}) {
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <>
      {(Object.keys(ORB_POS) as AgentOrbId[]).map((id) => {
        const p = ORB_POS[id]!;
        const meta = AGENT_WORKFLOW[id];
        const state = states[id] ?? "waiting";
        const isAuditor = id === "auditor";
        return (
          <div key={id}>
            {onSelectAgent && (
              <button
                type="button"
                aria-label={`${meta.name}: ${stateChipLabel(state)}. Show what this agent did`}
                aria-pressed={selectedAgent === id}
                onClick={() => onSelectAgent?.(id)}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-card transition-colors hover:bg-white/[0.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cz-accent ${
                  selectedAgent === id
                    ? "bg-cz-info/10 ring-1 ring-cz-info/40"
                    : ""
                } ${isAuditor ? "h-[70px] w-[240px]" : "h-[130px] w-[130px]"}`}
                style={{
                  left: pct(p.x, 880),
                  top: pct(isAuditor ? p.y : p.y + 18, 330),
                }}
              />
            )}
            {!isAuditor && (
              <div
                className="pointer-events-none absolute flex w-[150px] -translate-x-1/2 flex-col items-center gap-1.5 text-center"
                style={{ left: pct(p.x, 880), top: pct(p.labelY + 14, 330) }}
              >
                <span className="text-xs leading-tight text-cz-muted">
                  {meta.step}
                </span>
                <StateChip state={state} />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function AgentMobileList({
  states,
  selectedAgent,
  onSelectAgent,
}: {
  states: Record<string, AgentOrbState>;
  selectedAgent?: AgentOrbId | null;
  onSelectAgent?: (id: AgentOrbId) => void;
}) {
  const agents: AgentOrbId[] = [...MAIN_STAGE_AGENTS, "auditor", "human"];
  return (
    <ul className="flex flex-col gap-2 px-4 py-4 lg:hidden">
      {agents.map((id, i) => (
        <li key={id} className="relative">
          {i > 0 && (
            <span
              className="absolute -top-2 left-6 h-2 w-px bg-cz-border"
              aria-hidden
            />
          )}
          <AgentLegendCell
            id={id}
            state={states[id] ?? "waiting"}
            selected={selectedAgent === id}
            onClick={() => onSelectAgent?.(id)}
            fullWidth
          />
        </li>
      ))}
    </ul>
  );
}

function AgentLegendCell({
  id,
  state,
  selected,
  onClick,
  fullWidth,
}: {
  id: AgentOrbId;
  state: AgentOrbState;
  selected?: boolean;
  onClick?: () => void;
  fullWidth?: boolean;
}) {
  const meta = AGENT_WORKFLOW[id];
  return (
    <button
      type="button"
      className={`flex flex-col items-center gap-1 rounded-control border px-2 py-2 text-center transition-colors hover:bg-white/[0.03] ${
        selected ? "border-cz-info/50 bg-cz-info/10" : "border-transparent"
      } ${fullWidth ? "w-full flex-row items-start text-left" : ""}`}
      onClick={onClick}
    >
      <span className="text-xs font-semibold text-cz-text">{meta.name}</span>
      <span className="text-[11px] leading-tight text-cz-muted">
        {meta.step}
      </span>
      <StateChip state={state} />
    </button>
  );
}

function StateChip({ state }: { state: AgentOrbState }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${CHIP_CLASS[state]}`}
    >
      {state === "working" && (
        <Loader2
          className="h-3 w-3 animate-spin"
          strokeWidth={1.75}
          aria-hidden
        />
      )}
      {state === "done" && (
        <Check className="h-3 w-3" strokeWidth={1.75} aria-hidden />
      )}
      {state === "sent_back" && (
        <Undo2 className="h-3 w-3" strokeWidth={1.75} aria-hidden />
      )}
      {stateChipLabel(state)}
    </span>
  );
}

function MotionBar({ caption, active }: { caption: string; active: boolean }) {
  return (
    <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-cz-border px-6 py-4">
      {active && (
        <Loader2
          className="h-4 w-4 animate-spin text-cz-info"
          strokeWidth={1.75}
          aria-hidden
        />
      )}
      <p className="text-sm leading-relaxed text-cz-secondary">{caption}</p>
    </div>
  );
}
