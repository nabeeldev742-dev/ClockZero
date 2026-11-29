"use client";

import { gsap } from "gsap";
import { useEffect, useRef, useState } from "react";

import {
  dependencyPathForEvidence,
  githubPermalink,
} from "@/lib/shared/evidence-display";
import type { EvidenceView } from "@/lib/shared/ui-types";

import { useMotionSafe } from "@/components/motion/useMotionSafe";

import { Badge } from "./Badge";

type Props = {
  open: boolean;
  evidence: EvidenceView[];
  focusId: string | null;
  releaseFilter: string | null;
  highlightLines?: [number, number] | null;
  onClose: () => void;
};

const COLLAPSE_CHARS = 480;

export function EvidenceDrawer({
  open,
  evidence,
  focusId,
  releaseFilter,
  highlightLines,
  onClose,
}: Props) {
  const panelRef = useRef<HTMLElement>(null);
  const reduceMotion = useMotionSafe();

  useEffect(() => {
    const el = panelRef.current;
    if (!el || !open) return;
    if (reduceMotion) {
      gsap.set(el, { x: 0, opacity: 1 });
      return;
    }
    gsap.fromTo(
      el,
      { x: "100%", opacity: 0.6 },
      { x: 0, opacity: 1, duration: 0.45, ease: "power3.out" },
    );
  }, [open, reduceMotion]);

  let list = evidence;
  if (focusId) list = evidence.filter((e) => e.id === focusId);
  else if (releaseFilter) {
    list = evidence.filter(
      (e) => (e.subject as { releaseId?: string }).releaseId === releaseFilter,
    );
  }

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-30 bg-black/50 backdrop-blur-[2px]"
        aria-hidden
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        className="cz-drawer fixed inset-y-0 right-0 z-40 w-full max-w-md p-5"
        aria-label="Evidence drawer"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-100">Evidence</h2>
          <button
            type="button"
            className="rounded px-2 py-1 text-sm text-slate-300 focus-visible:ring-2 focus-visible:ring-sky-400"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        {releaseFilter && (
          <p className="mt-1 break-all text-sm text-slate-400">
            Filtered: {releaseFilter}
          </p>
        )}
        <ul className="mt-4 max-h-[calc(100vh-6rem)] space-y-4 overflow-y-auto overflow-x-hidden">
          {list.map((ev) => (
            <EvidenceItem
              key={ev.id}
              ev={ev}
              focused={ev.id === focusId}
              highlightLines={ev.id === focusId ? highlightLines : null}
            />
          ))}
        </ul>
      </aside>
    </>
  );
}

function EvidenceItem({
  ev,
  focused,
  highlightLines,
}: {
  ev: EvidenceView;
  focused: boolean;
  highlightLines?: [number, number] | null;
}) {
  const unavailable =
    ev.excerpt.toLowerCase().includes("unavailable") ||
    String((ev.source as { name?: string }).name ?? "").includes("unavailable");

  return (
    <li
      className={`rounded border p-3 text-sm ${
        focused
          ? "border-sky-400/60 bg-sky-500/10"
          : "border-white/12 bg-white/[0.03]"
      }`}
    >
      <p className="font-mono text-xs font-semibold text-slate-200">{ev.id}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        <Badge>{ev.kind}</Badge>
        <Badge tone="neutral">Reliability {ev.reliability}</Badge>
        {ev.simulated && <Badge tone="simulated">SIMULATED</Badge>}
        {ev.fallbackUsed && <Badge tone="warning">Snapshot</Badge>}
        {unavailable && <Badge tone="muted">Source unavailable</Badge>}
      </div>
      <EvidenceSource source={ev.source} permalink={githubPermalink(ev)} />
      {dependencyPathForEvidence(ev) && (
        <p className="mt-2 font-mono text-xs text-cz-secondary">
          {dependencyPathForEvidence(ev)}
        </p>
      )}
      <EvidenceLocation location={ev.location} kind={ev.kind} />
      <ExcerptBlock
        kind={ev.kind}
        excerpt={ev.excerpt}
        highlightLines={highlightLines ?? undefined}
      />
      {ev.sha256 && (
        <p className="mt-2 break-all font-mono text-[10px] text-slate-500">
          sha256: {ev.sha256}
        </p>
      )}
    </li>
  );
}

function EvidenceSource({
  source,
  permalink,
}: {
  source: Record<string, unknown>;
  permalink?: string;
}) {
  const name = String(source.name ?? "source");
  const url =
    permalink ?? (typeof source.url === "string" ? source.url : undefined);
  const retrieved = String(source.retrievedAt ?? "");
  return (
    <p className="mt-1 break-words text-xs text-slate-400">
      {url ? (
        <a
          href={url}
          className="cz-link text-sm no-underline hover:underline"
          rel="noopener noreferrer"
          target="_blank"
        >
          View on GitHub ↗
        </a>
      ) : (
        name
      )}
      {retrieved && ` · ${retrieved}`}
    </p>
  );
}

function EvidenceLocation({
  location,
  kind,
}: {
  location?: Record<string, unknown> | null;
  kind: string;
}) {
  if (!location) return null;
  const file = location.file as string | undefined;
  const lines = location.lines as [number, number] | undefined;
  if (!file) return null;
  return (
    <p className="mt-2 font-mono text-xs font-medium text-slate-300">
      {file}
      {lines ? ` · lines ${lines[0]}–${lines[1]}` : ""}
      {kind === "CODE" ? " (quoted below)" : ""}
    </p>
  );
}

function ExcerptBlock({
  kind,
  excerpt,
  highlightLines,
}: {
  kind: string;
  excerpt: string;
  highlightLines?: [number, number];
}) {
  const [open, setOpen] = useState(false);
  const isCode = kind === "CODE";
  const long = excerpt.length > COLLAPSE_CHARS;
  const show = long && !open ? `${excerpt.slice(0, COLLAPSE_CHARS)}…` : excerpt;

  return (
    <div className="mt-2 min-w-0">
      <pre
        className={`max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded border border-[#1A2130] bg-[#05070C] p-2 text-xs text-cz-text ${
          isCode ? "font-mono leading-relaxed" : "font-sans"
        }`}
      >
        {isCode && highlightLines
          ? highlightExcerpt(show, highlightLines)
          : show}
      </pre>
      {long && (
        <button
          type="button"
          className="mt-1 text-xs font-medium text-sky-300 underline focus-visible:ring-2 focus-visible:ring-sky-400"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Show less" : "Show full excerpt"}
        </button>
      )}
    </div>
  );
}

function highlightExcerpt(text: string, [from, to]: [number, number]) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const n = i + 1;
    const hit = n >= from && n <= to;
    return (
      <span
        key={i}
        className={hit ? "bg-[rgba(255,122,69,.22)] text-cz-text" : undefined}
      >
        {line}
        {"\n"}
      </span>
    );
  });
}
