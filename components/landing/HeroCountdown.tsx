import { AgentOrb } from "@/components/agents/AgentOrb";

/** Decorative hero ring (mockup-style), not tied to a live run. */
export function HeroCountdown() {
  const ringAgents = [
    { id: "coordinator" as const, label: "Coordinator", pos: "top" },
    { id: "intel" as const, label: "Intel", pos: "right" },
    { id: "investigator" as const, label: "Investigator", pos: "right-bottom" },
    { id: "verifier" as const, label: "Verifier", pos: "bottom" },
    { id: "reporting" as const, label: "Reporting", pos: "left-bottom" },
    { id: "auditor" as const, label: "Auditor", pos: "left" },
  ];

  return (
    <div
      className="relative mx-auto flex min-h-[360px] max-w-lg items-center justify-center sm:min-h-[480px]"
      role="img"
      aria-label="24-hour countdown ring with six agents around it"
    >
      <svg
        className="absolute h-full w-full max-w-[520px]"
        viewBox="0 0 500 500"
        aria-hidden
      >
        <circle cx="250" cy="250" r="166" fill="none" stroke="#1A2130" strokeWidth="14" />
        <circle
          cx="250"
          cy="250"
          r="166"
          fill="none"
          stroke="#FF7A45"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray="1043"
          strokeDashoffset="42"
          transform="rotate(-90 250 250)"
        />
        <text
          x="250"
          y="230"
          textAnchor="middle"
          fill="#8C98AD"
          fontFamily="var(--font-jetbrains-mono)"
          fontSize="13"
        >
          EARLY WARNING DUE IN
        </text>
        <text
          x="250"
          y="284"
          textAnchor="middle"
          fill="#F3F6FB"
          fontFamily="var(--font-space-grotesk)"
          fontWeight="600"
          fontSize="52"
        >
          23:41:18
        </text>
      </svg>
      <div className="relative grid h-[280px] w-[280px] place-items-center sm:h-[340px] sm:w-[340px]">
        {ringAgents.map((a) => (
          <div
            key={a.id}
            className={`absolute ${positionClass(a.pos)} flex flex-col items-center`}
          >
            <AgentOrb agent={a.id} size="mini" state="done" showHalo />
            <span className="mt-1 text-xs text-cz-muted">{a.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function positionClass(pos: string) {
  switch (pos) {
    case "top":
      return "left-1/2 top-0 -translate-x-1/2";
    case "right":
      return "right-0 top-1/4";
    case "right-bottom":
      return "bottom-4 right-2";
    case "bottom":
      return "bottom-0 left-1/2 -translate-x-1/2";
    case "left-bottom":
      return "bottom-4 left-2";
    case "left":
      return "left-0 top-1/4";
    default:
      return "";
  }
}