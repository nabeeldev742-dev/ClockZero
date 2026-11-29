"use client";

import { cn } from "@/lib/utils";

import type { AgentOrbId, AgentOrbSize, AgentOrbState } from "./agent-types";
import { ORB_SIZE_PX } from "./agent-types";

type Props = {
  agent: AgentOrbId;
  size?: AgentOrbSize;
  state?: AgentOrbState;
  className?: string;
  label?: string;
  showHalo?: boolean;
  /** Show the agent's own colours and icon at full strength, without motion (About page, legends). */
  identity?: boolean;
};

const CORE: Record<
  AgentOrbId,
  { c1: string; c2: string; haloColor?: string; nameClass?: string }
> = {
  coordinator: { c1: "#8DAEFF", c2: "rgba(122,162,255,.38)" },
  intel: { c1: "#8DAEFF", c2: "rgba(122,162,255,.38)" },
  investigator: { c1: "#8DAEFF", c2: "rgba(122,162,255,.5)" },
  auditor: {
    c1: "#FF8A96",
    c2: "rgba(255,92,108,.42)",
    haloColor: "#FF8A96",
    nameClass: "text-[#FF9AA5]",
  },
  verifier: { c1: "#8DAEFF", c2: "rgba(122,162,255,.38)" },
  reporting: { c1: "#8DAEFF", c2: "rgba(122,162,255,.38)" },
  law: {
    c1: "#FF9B6E",
    c2: "rgba(255,122,69,.42)",
    haloColor: "#FF9B6E",
    nameClass: "text-[#FFB08F]",
  },
  human: {
    c1: "#EBDDBD",
    c2: "rgba(235,221,189,.28)",
    haloColor: "#EBDDBD",
    nameClass: "text-cz-ivory",
  },
};

export function AgentOrb({
  agent,
  size = "md",
  state = "waiting",
  className,
  label,
  showHalo = true,
  identity = false,
}: Props) {
  const wrap = ORB_SIZE_PX[size];
  const orb = Math.round(wrap * (84 / 132));
  const icon = Math.round(orb * (30 / 84));
  const palette = CORE[agent];
  const waiting = state === "waiting" && !identity;
  const working = state === "working" && !identity;
  const done = state === "done";
  const sentBack = state === "sent_back";

  const c1 = done ? "#6BE8B2" : waiting ? "#5C6A82" : palette.c1;
  const c2 = done
    ? "rgba(61,220,151,.28)"
    : waiting
      ? "rgba(92,106,130,.2)"
      : palette.c2;

  const haloOn = showHalo && !waiting;
  const haloAnimate = working && !sentBack;
  const lawNoMotion = agent === "law";

  return (
    <div
      className={cn("flex flex-col items-center gap-2", className)}
      title={label}
    >
      <div
        className="relative flex items-center justify-center"
        style={{ width: wrap, height: wrap }}
      >
        {haloOn && (
          <svg
            className={cn(
              "absolute inset-0 overflow-visible",
              sentBack && "orb-sent-back",
              palette.haloColor && `text-[${palette.haloColor}]`,
            )}
            style={{
              width: wrap,
              height: wrap,
              color: palette.haloColor ?? "#8DAEFF",
              opacity: done ? 0.35 : sentBack ? 1 : 1,
            }}
            viewBox="0 0 132 132"
            aria-hidden
          >
            <AgentHalo
              agent={agent}
              animate={haloAnimate && !lawNoMotion}
              dim={done}
            />
          </svg>
        )}
        <div
          className={cn(
            "relative flex items-center justify-center rounded-full border",
            working && "shadow-[0_0_0_6px_rgba(122,162,255,.12),0_0_30px_rgba(122,162,255,.5)]",
          )}
          style={{
            width: orb,
            height: orb,
            borderColor: "rgba(255,255,255,.12)",
            background: `radial-gradient(120% 120% at 30% 20%,rgba(255,255,255,.16) 0%,rgba(255,255,255,.04) 38%,rgba(255,255,255,0) 60%),radial-gradient(70% 70% at 50% 60%,${c2} 0%,rgba(0,0,0,0) 75%),#0E131D`,
            boxShadow: `inset 0 1px 0 rgba(255,255,255,.2),inset 0 -12px 24px rgba(0,0,0,.45),0 18px 40px -16px ${c1}`,
            color: c1,
            opacity: waiting ? 0.7 : 1,
          }}
        >
          {done ? (
            <svg
              width={icon}
              height={icon}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M6 12l4 4 8-8" />
            </svg>
          ) : sentBack ? (
            <svg
              width={icon}
              height={icon}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M8 8l8 8M16 8l-8 8" />
            </svg>
          ) : (
            <AgentIcon agent={agent} size={icon} />
          )}
        </div>
      </div>
      {label && (
        <span
          className={cn(
            "text-center text-xs text-cz-muted",
            palette.nameClass,
            size === "lg" && "text-sm font-display font-semibold text-cz-text",
          )}
        >
          {label}
        </span>
      )}
    </div>
  );
}

function AgentIcon({ agent, size }: { agent: AgentOrbId; size: number }) {
  const p = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (agent) {
    case "coordinator":
      return (
        <svg {...p}>
          <circle cx="5" cy="12" r="2" />
          <circle cx="19" cy="5" r="2" />
          <circle cx="19" cy="19" r="2" />
          <path d="M7 12h3c2 0 3-1 4-3l1.5-2.5M10 12c2 0 3 1 4 3l1.5 2.5" />
        </svg>
      );
    case "intel":
      return (
        <svg {...p}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <path d="M12 12l5.5-5.5" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
        </svg>
      );
    case "investigator":
      return (
        <svg {...p}>
          <path d="M10 9l-3 3 3 3M14 9l3 3-3 3" />
        </svg>
      );
    case "auditor":
      return (
        <svg {...p}>
          <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case "verifier":
      return (
        <svg {...p}>
          <path d="M5 12l4 4 10-10" />
        </svg>
      );
    case "reporting":
      return (
        <svg {...p}>
          <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h4" />
        </svg>
      );
    case "law":
      return (
        <svg {...p}>
          <path d="M12 4v16M7 20h10M5 7h14" />
          <path d="M5 7l-2.5 6a2.5 2.5 0 005 0zM19 7l-2.5 6a2.5 2.5 0 005 0z" />
        </svg>
      );
    case "human":
      return (
        <svg {...p}>
          <path d="M3 17c2.5-5 4.5-7 5.5-6s-1.5 5 .5 5 3.5-5 5-5-0.5 4 1 4 2.5-2 3.5-3" />
          <path d="M3 21h18" />
        </svg>
      );
    default:
      return null;
  }
}

function AgentHalo({
  agent,
  animate,
  dim,
}: {
  agent: AgentOrbId;
  animate: boolean;
  dim: boolean;
}) {
  const op = dim ? 0.35 : 1;
  switch (agent) {
    case "coordinator":
      return (
        <>
          <circle
            cx="66"
            cy="66"
            r="58"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.3 * op}
            strokeWidth="1"
          />
          <g className={animate ? "orb-halo-spin" : undefined}>
            <circle cx="66" cy="8" r="3.5" fill="currentColor" />
            <circle
              cx="116.2"
              cy="95"
              r="2.5"
              fill="currentColor"
              fillOpacity={0.7}
            />
            <circle cx="15.8" cy="95" r="3" fill="#FF7A45" />
          </g>
        </>
      );
    case "intel":
      return (
        <>
          <circle
            cx="66"
            cy="66"
            r="57"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.45 * op}
            strokeWidth="5"
            strokeDasharray="1.2 13.7"
          />
          <g className={animate ? "orb-halo-sweep" : undefined}>
            <path
              d="M66 6 A60 60 0 0 1 117.96 36"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        </>
      );
    case "investigator":
      return (
        <>
          <g
            className={animate ? "orb-halo-breathe" : undefined}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M8 30V8h22M102 8h22v22M124 102v22h-22M30 124H8v-22" />
          </g>
          <path
            d="M20 66h92"
            stroke="currentColor"
            strokeOpacity={0.25}
            strokeDasharray="2 4"
          />
        </>
      );
    case "auditor":
      return (
        <>
          <circle
            cx="66"
            cy="66"
            r="56"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.6 * op}
            strokeWidth="1.5"
          />
          <circle
            cx="66"
            cy="66"
            r="63"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.22 * op}
            strokeDasharray="2 6"
          />
          <path
            d="M66 2v13M66 117v13M2 66h13M117 66h13"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      );
    case "verifier":
      return (
        <>
          <circle
            cx="66"
            cy="66"
            r="57"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.5 * op}
            strokeWidth="1.5"
          />
          <circle
            cx="66"
            cy="66"
            r="62"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.15 * op}
            strokeWidth="1"
          />
          <circle
            cx="66"
            cy="9"
            r="4"
            fill="#0A0E15"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </>
      );
    case "reporting":
      return (
        <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
          <path d="M24 108 A58 58 0 0 1 8 66" strokeOpacity={0.3 * op} />
          <path d="M18 116 A64 64 0 0 1 2 66" strokeOpacity={0.2 * op} />
          <path d="M108 108 A58 58 0 0 0 124 66" strokeOpacity={0.9 * op} />
          <path d="M114 116 A64 64 0 0 0 130 66" strokeOpacity={0.55 * op} />
          <path d="M120 124 A70 70 0 0 0 136 66" strokeOpacity={0.3 * op} />
        </g>
      );
    case "law":
      return (
        <>
          <polygon
            points="116.2,37 116.2,95 66,124 15.8,95 15.8,37 66,8"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.7 * op}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <g fill="currentColor">
            <circle cx="66" cy="8" r="2.5" />
            <circle cx="116.2" cy="37" r="2.5" />
            <circle cx="116.2" cy="95" r="2.5" />
            <circle cx="66" cy="124" r="2.5" />
            <circle cx="15.8" cy="95" r="2.5" />
            <circle cx="15.8" cy="37" r="2.5" />
          </g>
        </>
      );
    case "human":
      return (
        <>
          <g className={animate ? "orb-halo-slow" : undefined}>
            <circle
              cx="66"
              cy="66"
              r="58"
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.75 * op}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="0.1 9.1"
            />
          </g>
          <circle
            cx="66"
            cy="66"
            r="51"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.25 * op}
            strokeWidth="1"
          />
        </>
      );
    default:
      return null;
  }
}