"use client";

import type { AgentOrbState } from "@/lib/shared/agent-ui";
import { useMotionSafe } from "@/components/motion/useMotionSafe";

type Props = {
  states: Record<string, AgentOrbState>;
  rejections: number;
  verified: number;
  auditorCaption: string;
};

const MAIN_ORDER = [
  "coordinator",
  "intel",
  "investigator",
  "verifier",
  "reporting",
] as const;

type MainId = (typeof MAIN_ORDER)[number];

const MAIN: Record<
  MainId,
  { x: number; y: number; labelY: number; flowPath: string | null }
> = {
  coordinator: { x: 70, y: 230, labelY: 282, flowPath: null },
  intel: { x: 250, y: 230, labelY: 282, flowPath: "M96 230 H 224" },
  investigator: {
    x: 410,
    y: 230,
    labelY: 282,
    flowPath: "M276 230 H 384",
  },
  verifier: {
    x: 620,
    y: 230,
    labelY: 282,
    flowPath: "M440 230 H 590",
  },
  reporting: {
    x: 810,
    y: 230,
    labelY: 282,
    flowPath: "M650 230 H 784",
  },
};

const LABELS: Record<MainId, string> = {
  coordinator: "Coordinator",
  intel: "Intel",
  investigator: "Investigator",
  verifier: "Verifier",
  reporting: "Reporting",
};

function pickWorkingMain(states: Record<string, AgentOrbState>): MainId | null {
  let found: MainId | null = null;
  for (const id of MAIN_ORDER) {
    if (states[id] === "working") found = id;
  }
  return found;
}

export function anyMainOrAuditorWorking(
  states: Record<string, AgentOrbState>,
): boolean {
  if (pickWorkingMain(states)) return true;
  return states.auditor === "working";
}

export function AgentFlowRoomSvg({
  states,
  auditorCaption,
}: Props) {
  const reduce = useMotionSafe();
  const workingMain = pickWorkingMain(states);
  const flowPath = workingMain ? MAIN[workingMain].flowPath : null;
  const animateFlow = Boolean(flowPath) && !reduce;

  return (
    <svg
      viewBox="0 0 880 330"
      role="img"
      aria-label="Live agent stage"
      className={`block h-auto min-h-[220px] w-full flex-1 overflow-visible${reduce || !animateFlow ? " cz-no-motion" : ""}`}
    >
      <defs>
        <radialGradient id="room-iHi" cx="30%" cy="22%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity=".24" />
          <stop offset=".45" stopColor="#fff" stopOpacity=".05" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="room-iG" cx="50%" cy="62%" r="60%">
          <stop offset="0" stopColor="#3DDC97" stopOpacity=".45" />
          <stop offset="1" stopColor="#3DDC97" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="room-iB" cx="50%" cy="62%" r="60%">
          <stop offset="0" stopColor="#7AA2FF" stopOpacity=".9" />
          <stop offset="1" stopColor="#7AA2FF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="room-iR" cx="50%" cy="62%" r="60%">
          <stop offset="0" stopColor="#FF5C6C" stopOpacity=".5" />
          <stop offset="1" stopColor="#FF5C6C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="room-iGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#7AA2FF" stopOpacity=".35" />
          <stop offset="1" stopColor="#7AA2FF" stopOpacity="0" />
        </radialGradient>
        {flowPath ? <path id="room-flow" d={flowPath} /> : null}
      </defs>

      <g fill="none" stroke="#232C3D" strokeWidth="1.5">
        <path d="M96 230 H 224" />
        <path d="M276 230 H 384" />
        <path d="M440 230 H 590" />
        <path d="M650 230 H 784" />
        {(states.coordinator === "sent_back" ||
          states.investigator === "sent_back" ||
          states.verifier === "sent_back") && (
          <>
            <path
              d="M410 204 C 410 150, 432 116, 444 104"
              stroke="#FF5C6C"
              strokeOpacity=".45"
            />
            <path
              d="M620 204 C 610 150, 490 110, 474 100"
              stroke="#FF5C6C"
              strokeOpacity=".45"
            />
          </>
        )}
      </g>

      {flowPath ? (
        <>
          <use
            href="#room-flow"
            fill="none"
            stroke="#7AA2FF"
            strokeWidth="2"
            className="flow-dash"
          />
          <circle r="5" fill="#C7D6FF">
            <animateMotion dur="0.6s" repeatCount="indefinite">
              <mpath href="#room-flow" />
            </animateMotion>
          </circle>
        </>
      ) : null}

      {MAIN_ORDER.map((id) => (
        <MainRowOrb
          key={id}
          id={id}
          state={states[id] ?? "waiting"}
          large={workingMain === id}
          reduce={reduce}
        />
      ))}

      <AuditorOrb
        state={states.auditor ?? "waiting"}
        caption={auditorCaption}
        reduce={reduce}
      />
    </svg>
  );
}

function MainRowOrb({
  id,
  state,
  large,
  reduce,
}: {
  id: MainId;
  state: AgentOrbState;
  large: boolean;
  reduce: boolean;
}) {
  const { x, y, labelY } = MAIN[id];
  const effective =
    state === "working" && !large ? ("done" as const) : state;
  const waiting = effective === "waiting";
  const done = effective === "done";
  const sentBack = effective === "sent_back";
  const working = effective === "working" && large;
  const r = working ? 28 : 18;
  const haloScale = working ? 0.68 : 0.41;
  const haloOff = 66 * haloScale;
  const hx = x - haloOff;
  const hy = y - haloOff;
  const labelFill = working
    ? "#E7ECF4"
    : waiting
      ? "#6B7891"
      : sentBack
        ? "#FF9AA5"
        : "#B6C1D3";
  const yLabel = working ? labelY : MAIN[id].labelY;

  const fillGrad = working
    ? "url(#room-iB)"
    : done
      ? "url(#room-iG)"
      : sentBack
        ? "url(#room-iR)"
        : undefined;

  return (
    <g opacity={waiting ? 0.55 : 1}>
      {working ? (
        <circle cx={x} cy={y} r={70} fill="url(#room-iGlow)" />
      ) : null}
      <SignatureHalo
        id={id}
        x={hx}
        y={hy}
        scale={haloScale}
        state={effective}
        working={working}
        reduce={reduce}
      />
      <circle cx={x} cy={y} r={r} fill="#0E131D" />
      {fillGrad ? <circle cx={x} cy={y} r={r} fill={fillGrad} /> : null}
      <circle
        cx={x}
        cy={y}
        r={r}
        fill="url(#room-iHi)"
        stroke={
          sentBack ? "#FF8A96" : waiting ? "#33405A" : "#fff"
        }
        strokeOpacity={sentBack ? 0.65 : waiting ? 1 : 0.14}
      />
      <OrbIcon id={id} x={x} y={y} state={effective} working={working} r={r} />
      <text
        x={x}
        y={yLabel}
        fill={labelFill}
        fontFamily="Space Grotesk"
        fontWeight="600"
        fontSize="14"
        textAnchor="middle"
      >
        {LABELS[id]}
      </text>
    </g>
  );
}

function SignatureHalo({
  id,
  x,
  y,
  scale,
  state,
  working,
  reduce,
}: {
  id: MainId;
  x: number;
  y: number;
  scale: number;
  state: AgentOrbState;
  working: boolean;
  reduce: boolean;
}) {
  const sentBack = state === "sent_back";
  const done = state === "done";
  const waiting = state === "waiting";
  if (waiting && id === "reporting") return null;

  const green = done && !sentBack;
  const stroke = sentBack
    ? "#FF8A96"
    : green
      ? "#6BE8B2"
      : working
        ? "#6BE8B2"
        : "#6BE8B2";
  const opacity = waiting ? 0.35 : sentBack ? 0.85 : green ? 0.4 : 0.7;

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {id === "coordinator" && (
        <>
          <circle
            cx="66"
            cy="66"
            r="58"
            fill="none"
            stroke={stroke}
            strokeOpacity={opacity}
            strokeWidth="2"
          />
          <circle
            cx="66"
            cy="8"
            r="5"
            fill={stroke}
            fillOpacity={waiting ? 0.35 : 0.6}
          />
        </>
      )}
      {id === "intel" && (
        <circle
          cx="66"
          cy="66"
          r="57"
          fill="none"
          stroke={stroke}
          strokeOpacity={opacity}
          strokeWidth="6"
          strokeDasharray="1.2 13.7"
        />
      )}
      {id === "investigator" && (
        <path
          d="M8 30V8h22M102 8h22v22M124 102v22h-22M30 124H8v-22"
          fill="none"
          stroke={stroke}
          strokeOpacity={sentBack ? 0.7 : green ? 0.5 : 0.5}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
      {id === "verifier" && (
        <>
          <circle
            cx="66"
            cy="66"
            r="57"
            fill="none"
            stroke={stroke}
            strokeOpacity={opacity}
            strokeWidth="1.5"
          />
          <circle
            cx="66"
            cy="66"
            r="62"
            fill="none"
            stroke={stroke}
            strokeOpacity={opacity * 0.35}
          />
          {working && !reduce ? (
            <g>
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 66 66"
                to="360 66 66"
                dur="3s"
                repeatCount="indefinite"
              />
              <circle
                cx="66"
                cy="9"
                r="4"
                fill="#0E131D"
                stroke={stroke}
                strokeWidth="1.5"
              />
            </g>
          ) : (
            <circle
              cx="66"
              cy="9"
              r="4"
              fill="#0E131D"
              stroke={stroke}
              strokeWidth="1.5"
            />
          )}
        </>
      )}
      {id === "reporting" && !waiting && (
        <g
          transform="translate(53 53) scale(.9)"
          fill="none"
          stroke={green ? "#6BE8B2" : "#6B7891"}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
          <path d="M14 3v5h5" />
        </g>
      )}
    </g>
  );
}

function OrbIcon({
  id,
  x,
  y,
  state,
  working,
  r,
}: {
  id: MainId;
  x: number;
  y: number;
  state: AgentOrbState;
  working: boolean;
  r: number;
}) {
  const done = state === "done";
  const waiting = state === "waiting";
  const ix = x - r * 0.38;
  const iy = y - 2;

  if (done) {
    return (
      <path
        d={`M${ix} ${iy}l5 5 9-9`}
        stroke="#6BE8B2"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  }

  if (working && id === "verifier") {
    return (
      <g
        transform={`translate(${x - 12} ${y - 12})`}
        fill="none"
        stroke="#E7ECF4"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12l4 4 10-10" />
      </g>
    );
  }

  if (waiting && id === "reporting") {
    return (
      <g
        transform={`translate(${x - 11} ${y - 11}) scale(.9)`}
        fill="none"
        stroke="#6B7891"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
        <path d="M14 3v5h5" />
      </g>
    );
  }

  return null;
}

function AuditorOrb({
  state,
  caption,
  reduce,
}: {
  state: AgentOrbState;
  caption: string;
  reduce: boolean;
}) {
  const x = 454;
  const y = 84;
  const working = state === "working";
  const done = state === "done";
  const sentBack = state === "sent_back";
  const waiting = state === "waiting";

  const strokeOp = working ? 0.95 : sentBack ? 0.85 : done ? 0.55 : 0.65;
  const pulse = working && !reduce;

  return (
    <g opacity={waiting ? 0.75 : 1}>
      <g transform="translate(427 57) scale(.41)">
        <circle
          cx="66"
          cy="66"
          r="56"
          fill="none"
          stroke="#FF8A96"
          strokeOpacity={strokeOp}
          strokeWidth={working ? 3 : 2.5}
        >
          {pulse ? (
            <animate
              attributeName="strokeOpacity"
              values="0.65;1;0.65"
              dur="2s"
              repeatCount="indefinite"
            />
          ) : null}
        </circle>
        <path
          d="M66 2v13M66 117v13M2 66h13M117 66h13"
          stroke="#FF8A96"
          strokeWidth="4"
          strokeLinecap="round"
          strokeOpacity={strokeOp}
        />
      </g>
      <circle cx={x} cy={y} r={18} fill="#0E131D" />
      <circle
        cx={x}
        cy={y}
        r={18}
        fill={working ? "url(#room-iR)" : "url(#room-iR)"}
        fillOpacity={working ? 0.75 : 0.5}
      />
      <circle
        cx={x}
        cy={y}
        r={18}
        fill="url(#room-iHi)"
        stroke="#fff"
        strokeOpacity=".14"
      />
      <g
        transform="translate(445 75) scale(.75)"
        fill="none"
        stroke="#FF8A96"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" />
      </g>
      <text
        x={500}
        y={80}
        textAnchor="start"
        fill="#FF8A96"
        fontFamily="Space Grotesk"
        fontWeight="600"
        fontSize="14"
      >
        Auditor
      </text>
      <text
        x={500}
        y={98}
        fill="#8C98AD"
        fontFamily="Inter"
        fontSize="12"
      >
        {caption}
      </text>
    </g>
  );
}