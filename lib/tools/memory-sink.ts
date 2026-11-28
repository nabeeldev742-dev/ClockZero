import { createHash } from "node:crypto";

import { formatEvidenceId } from "@/lib/shared/ids";

import type { EvidenceDraft, EvidenceSink } from "./types";

export function createMemoryEvidenceSink(): EvidenceSink & {
  readonly drafts: EvidenceDraft[];
} {
  let seq = 0;
  const drafts: EvidenceDraft[] = [];

  return {
    drafts,
    add(draft: EvidenceDraft): string {
      const sha256 = createHash("sha256").update(draft.excerpt).digest("hex");
      const withHash = { ...draft, sha256 };
      drafts.push(withHash);
      seq += 1;
      return formatEvidenceId(seq);
    },
  };
}