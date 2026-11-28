"use client";

import { useState } from "react";

import { Timeline } from "@/components/investigation/Timeline";
import { buildTimelineCards, claimsById } from "@/lib/shared/investigation-view";
import type { ApiEventsPayload } from "@/lib/shared/ui-types";

type Props = {
  data: ApiEventsPayload;
  open: boolean;
  onEvidenceClick: (id: string) => void;
};

export function EventLogCollapse({ data, open: openProp, onEvidenceClick }: Props) {
  const [manualOpen, setManualOpen] = useState(false);
  const open = openProp || manualOpen;

  const cards = buildTimelineCards(data.events, data.claims, data.run.status);
  const claims = claimsById(data.claims);

  return (
    <section className="cz-panel-room overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between px-5 py-4 text-left font-display text-sm font-semibold"
        aria-expanded={open}
        onClick={() => setManualOpen((o) => !o)}
      >
        All {data.events.length} events
        <span className="text-cz-muted">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="border-t border-[#1A2130] px-2 pb-4">
          <Timeline cards={cards} claims={claims} onEvidenceClick={onEvidenceClick} />
        </div>
      )}
    </section>
  );
}