"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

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
    <section className="cz-glass overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left"
        aria-expanded={open}
        onClick={() => setManualOpen((o) => !o)}
      >
        <span>
          <span className="cz-h3 block">Technical details</span>
          <span className="text-sm text-cz-muted">
            Event log, claim ids, evidence ids, costs
          </span>
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-cz-muted transition-transform duration-cz ${open ? "rotate-180" : ""}`}
          strokeWidth={1.75}
          aria-hidden
        />
      </button>
      {open && (
        <div className="border-t border-cz-border px-2 pb-4">
          <Timeline cards={cards} claims={claims} onEvidenceClick={onEvidenceClick} />
        </div>
      )}
    </section>
  );
}