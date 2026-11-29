"use client";

import {
  AgentFlowRoomSvg,
  anyMainOrAuditorWorking,
} from "@/components/agents/AgentFlowRoomSvg";
import type { AgentOrbState } from "@/lib/shared/agent-ui";
import { countVerifiedClaims } from "@/lib/shared/room-view";
import type { ClaimView } from "@/lib/shared/ui-types";

type Props = {
  states: Record<string, AgentOrbState>;
  claims: ClaimView[];
  caption: string;
  rejections: number;
};

export function AgentStage({ states, claims, caption, rejections }: Props) {
  const verified = countVerifiedClaims(claims);
  const auditorCaption =
    rejections > 0
      ? `${rejections} claim${rejections === 1 ? "" : "s"} sent back · ${verified} verified`
      : `${verified} verified`;

  return (
    <section
      aria-label="Agent stage"
      className="cz-panel-room flex min-h-[330px] flex-col overflow-hidden bg-[radial-gradient(80%_90%_at_55%_45%,rgba(122,162,255,.09),rgba(17,22,33,.72)_70%)]"
    >
      <div className="flex flex-1 flex-col px-1 pt-1">
        <AgentFlowRoomSvg
          states={states}
          rejections={rejections}
          verified={verified}
          auditorCaption={auditorCaption}
        />
      </div>
      <MotionBar caption={caption} active={anyMainOrAuditorWorking(states)} />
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