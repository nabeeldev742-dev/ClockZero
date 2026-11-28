"use client";

import { useEffect, useRef, useState } from "react";

import type { ClaimView, TimelineCardView } from "@/lib/shared/ui-types";

import { AgentCard } from "./AgentCard";

type Props = {
  cards: TimelineCardView[];
  claims: Map<string, ClaimView>;
  onEvidenceClick: (id: string) => void;
};

export function Timeline({ cards, claims, onEvidenceClick }: Props) {
  const endRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [highlightKey, setHighlightKey] = useState<string | null>(null);

  useEffect(() => {
    if (!paused && endRef.current) {
      endRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [cards.length, paused]);

  return (
    <section id="timeline" aria-label="Agent timeline" className="flex min-h-0 flex-col">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">
        Agent timeline
      </h2>
      <div
        ref={scrollerRef}
        className="max-h-[min(70vh,640px)] space-y-3 overflow-y-auto pr-1"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {cards.map((card) => (
          <div
            key={card.key}
            id={card.key}
            className={highlightKey === card.key ? "ring-2 ring-blue-500 rounded-lg" : ""}
          >
            <AgentCard
              card={card}
              claims={claims}
              onEvidenceClick={onEvidenceClick}
              onReinvestigate={setHighlightKey}
            />
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </section>
  );
}