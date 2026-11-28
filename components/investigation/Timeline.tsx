"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";

import {
  cardHasRejectedVerdict,
  cardHasReplan,
} from "@/lib/shared/view-motion";
import type { ClaimView, TimelineCardView } from "@/lib/shared/ui-types";

import { useMotionSafe } from "@/components/motion/useMotionSafe";

import { AgentCard } from "./AgentCard";

type Props = {
  cards: TimelineCardView[];
  claims: Map<string, ClaimView>;
  onEvidenceClick: (id: string) => void;
};

export function Timeline({ cards, claims, onEvidenceClick }: Props) {
  const endRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const seenKeysRef = useRef<Set<string>>(new Set());
  const prevCountRef = useRef(0);
  const reduceMotion = useMotionSafe();

  useEffect(() => {
    if (cards.length < prevCountRef.current) {
      seenKeysRef.current.clear();
    }
    prevCountRef.current = cards.length;
  }, [cards.length]);
  const [paused, setPaused] = useState(false);
  const [highlightKey, setHighlightKey] = useState<string | null>(null);

  useEffect(() => {
    if (!paused && endRef.current) {
      endRef.current.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "end",
      });
    }
  }, [cards.length, paused, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) {
      cards.forEach((c) => seenKeysRef.current.add(c.key));
      prevCountRef.current = cards.length;
      return;
    }

    const newCards = cards.filter((c) => !seenKeysRef.current.has(c.key));
    if (newCards.length === 0) return;

    const els = newCards
      .map((c) => cardRefs.current.get(c.key))
      .filter((el): el is HTMLDivElement => Boolean(el));

    if (els.length === 0) return;

    gsap.fromTo(
      els,
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.35,
        stagger: 0.08,
        ease: "power2.out",
      },
    );

    const root = scrollerRef.current;
    const coordEl = root?.querySelector<HTMLElement>('[data-agent="coordinator"]');

    for (const card of newCards) {
      seenKeysRef.current.add(card.key);
      const el = cardRefs.current.get(card.key);
      if (!el) continue;

      if (cardHasRejectedVerdict(card)) {
        const tl = gsap.timeline();
        tl.to(el, { x: -6, duration: 0.05, repeat: 5, yoyo: true, ease: "power1.inOut" });
        if (coordEl && coordEl !== el) {
          const cardBox = el.getBoundingClientRect();
          const coordBox = coordEl.getBoundingClientRect();
          const deltaY = coordBox.top - cardBox.top;
          tl.to(
            el,
            {
              y: deltaY * 0.35,
              scale: 0.97,
              duration: 0.45,
              ease: "power2.in",
            },
            ">-0.05",
          ).to(el, {
            y: 0,
            scale: 1,
            duration: 0.35,
            ease: "power2.out",
          });
        }
      }

      if (cardHasReplan(card)) {
        gsap.fromTo(
          el,
          { boxShadow: "0 0 0 0 rgba(251, 191, 36, 0.45)" },
          {
            boxShadow: "0 0 0 6px rgba(251, 191, 36, 0)",
            duration: 0.7,
            ease: "power2.out",
            clearProps: "boxShadow",
          },
        );
      }
    }

    prevCountRef.current = cards.length;
  }, [cards, reduceMotion]);

  return (
    <section
      id="timeline"
      aria-label="Agent timeline"
      className="glass-panel flex min-h-0 flex-col p-cz-4"
    >
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">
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
            ref={(node) => {
              if (node) cardRefs.current.set(card.key, node);
              else cardRefs.current.delete(card.key);
            }}
            className={
              highlightKey === card.key
                ? "rounded-lg ring-2 ring-sky-400"
                : reduceMotion
                  ? ""
                  : "opacity-100"
            }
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