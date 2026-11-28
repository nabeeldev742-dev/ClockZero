"use client";

import type { EvidenceView } from "@/lib/shared/ui-types";

import { Badge } from "./Badge";

type Props = {
  open: boolean;
  evidence: EvidenceView[];
  focusId: string | null;
  releaseFilter: string | null;
  onClose: () => void;
};

export function EvidenceDrawer({
  open,
  evidence,
  focusId,
  releaseFilter,
  onClose,
}: Props) {
  let list = evidence;
  if (focusId) list = evidence.filter((e) => e.id === focusId);
  else if (releaseFilter) {
    list = evidence.filter(
      (e) => (e.subject as { releaseId?: string }).releaseId === releaseFilter,
    );
  }

  if (!open) return null;

  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-neutral-200 bg-white p-4 shadow-xl dark:border-neutral-700 dark:bg-neutral-950"
      aria-label="Evidence drawer"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Evidence</h2>
        <button
          type="button"
          className="rounded px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-blue-600"
          onClick={onClose}
        >
          Close
        </button>
      </div>
      {releaseFilter && (
        <p className="mt-1 text-sm text-neutral-600">Filtered: {releaseFilter}</p>
      )}
      <ul className="mt-4 max-h-[calc(100vh-6rem)] space-y-4 overflow-y-auto">
        {list.map((ev) => (
          <li
            key={ev.id}
            className={`rounded border p-3 text-sm ${
              ev.id === focusId ? "border-blue-600" : "border-neutral-200"
            }`}
          >
            <p className="font-mono text-xs font-semibold">{ev.id}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              <Badge>{ev.kind}</Badge>
              <Badge tone="neutral">Reliability {ev.reliability}</Badge>
              {ev.simulated && <Badge tone="simulated">SIMULATED</Badge>}
              {ev.fallbackUsed && <Badge tone="warning">Snapshot</Badge>}
            </div>
            <EvidenceSource source={ev.source} />
            <pre className="mt-2 whitespace-pre-wrap font-sans text-neutral-800 dark:text-neutral-200">
              {ev.excerpt}
            </pre>
            <EvidenceLocation location={ev.location} />
            {ev.sha256 && (
              <p className="mt-2 font-mono text-[10px] text-neutral-500 break-all">
                sha256: {ev.sha256}
              </p>
            )}
          </li>
        ))}
      </ul>
    </aside>
  );
}

function EvidenceSource({ source }: { source: Record<string, unknown> }) {
  const name = String(source.name ?? "source");
  const url = typeof source.url === "string" ? source.url : undefined;
  const retrieved = String(source.retrievedAt ?? "");
  return (
    <p className="mt-1 text-xs text-neutral-600">
      {url ? (
        <a
          href={url}
          className="text-blue-700 underline focus-visible:ring-2 focus-visible:ring-blue-600 dark:text-blue-300"
          rel="noopener noreferrer"
          target="_blank"
        >
          {name}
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
}: {
  location?: Record<string, unknown> | null;
}) {
  if (!location) return null;
  const file = location.file as string | undefined;
  const lines = location.lines as [number, number] | undefined;
  if (!file) return null;
  return (
    <p className="mt-1 font-mono text-xs text-neutral-600">
      {file}
      {lines ? `:${lines[0]}-${lines[1]}` : ""}
    </p>
  );
}