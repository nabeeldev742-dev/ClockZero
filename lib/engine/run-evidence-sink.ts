import { createHash } from "node:crypto";

import type { EvidenceDraft, EvidenceSink } from "@/lib/tools/types";

import type { EvidenceRow } from "./types";

export function createRunEvidenceSink(
  allocateId: () => string,
  buffer: EvidenceRow[],
): EvidenceSink {
  return {
    add(draft: EvidenceDraft): string {
      const id = allocateId();
      const sha256 =
        draft.sha256 ?? createHash("sha256").update(draft.excerpt).digest("hex");
      buffer.push({
        id,
        kind: draft.kind,
        subject: draft.subject as Record<string, unknown>,
        source: draft.source as Record<string, unknown>,
        excerpt: draft.excerpt,
        location: draft.location as Record<string, unknown> | undefined,
        sha256,
        reliability: draft.reliability,
        simulated: draft.simulated,
        fallbackUsed: draft.fallbackUsed ?? false,
      });
      return id;
    },
  };
}