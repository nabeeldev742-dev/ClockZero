import { describe, expect, it } from "vitest";

import { chain } from "@/lib/domain/hashchain";
import { evidencePackFromSnapshot } from "@/lib/engine/evidence-pack-export";
import type { RunSnapshot } from "@/lib/engine/types";

describe("evidencePackFromSnapshot", () => {
  const hashable = [
    {
      seq: 1,
      at: "2026-11-28T10:00:00.000Z",
      agent: "coordinator" as const,
      kind: "run.created" as const,
      payload: {},
    },
    {
      seq: 2,
      at: "2026-11-28T10:00:01.000Z",
      agent: "intel" as const,
      kind: "agent.started" as const,
      payload: {},
    },
  ];

  const events = chain(hashable);

  const snapshot = {
    run: {
      id: "00000000-0000-4000-8000-000000000099",
      orgId: "nordwerk",
      scenario: "no-false-alarm",
      cve: "CVE-2024-29041",
      config: null,
      mode: "replay" as const,
      status: "completed" as const,
      awarenessAt: "2026-11-28T10:00:00.000Z",
      fixAvailableAt: null,
      plan: null,
      triggers: [],
      replanCounts: {},
      stepCount: 2,
      spendUsd: 0,
      lockUntil: null,
      investigatorDone: {},
      createdAt: "2026-11-28T09:00:00.000Z",
    },
    events,
    evidence: [],
    claims: [],
    verdicts: [],
    decisions: [],
    reports: [],
  } satisfies RunSnapshot;

  it("includes events with hash and prevHash", () => {
    const pack = evidencePackFromSnapshot(snapshot);
    expect(pack.format).toBe("clockzero-evidence-pack/1");
    expect(pack.events).toHaveLength(2);
    expect(pack.events[0]?.hash).toBeTruthy();
    expect(pack.events[0]?.prevHash).toBe("GENESIS");
    expect(pack.events[1]?.prevHash).toBe(pack.events[0]?.hash);
  });

  it("chain.ok is true for fixture run", () => {
    const pack = evidencePackFromSnapshot(snapshot);
    expect(pack.chain.ok).toBe(true);
    expect(pack.chain.algorithm).toBe("sha256");
  });
});