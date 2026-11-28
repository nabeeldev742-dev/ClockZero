import type { EvidenceKind } from "@/lib/shared/schemas";

export type ToolErrorCode =
  | "timeout"
  | "not_found"
  | "upstream"
  | "invalid_input"
  | "unavailable";

export type ToolResult<T> =
  | { ok: true; data: T; evidenceIds: string[]; fallbackUsed?: boolean }
  | { ok: false; error: ToolErrorCode; message: string };

export interface EvidenceDraft {
  kind: EvidenceKind;
  subject: { productId?: string; releaseId?: string; cve: string };
  source: { name: string; url?: string; retrievedAt: string };
  excerpt: string;
  location?: { file: string; lines: [number, number] };
  reliability: "A" | "B" | "C" | "S";
  simulated: boolean;
  fallbackUsed?: boolean;
  sha256?: string;
}

export interface EvidenceSink {
  add(d: EvidenceDraft): string;
}

export type ToolName =
  | "sbom.components"
  | "fleet.count"
  | "osv.query"
  | "osv.vuln"
  | "kev.lookup"
  | "euvd.lookup"
  | "epss.score"
  | "code.list"
  | "code.search"
  | "code.read"
  | "incidents.list";

export const ALL_TOOL_NAMES: ToolName[] = [
  "sbom.components",
  "fleet.count",
  "osv.query",
  "osv.vuln",
  "kev.lookup",
  "euvd.lookup",
  "epss.score",
  "code.list",
  "code.search",
  "code.read",
  "incidents.list",
];