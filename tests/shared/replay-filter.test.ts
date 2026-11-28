import { describe, expect, it } from "vitest";

import type { ChainEvent } from "@/lib/shared/events";
import {
  collectRevealedIds,
  filterReplayPayload,
  replayGapDelayMs,
  REPLAY_MAX_GAP_MS_AT_1X,
} from "@/lib/shared/replay-filter";
import type { ApiEventsPayload } from "@/lib/shared/ui-types";

const snapshot: Omit<ApiEventsPayload, "events"> = {
  run: { status: "awaiting_approval", spendUsd: 0.1, clocks: null },
  claims: [
    {
      id: "c1",
      agent: "investigator",
      type: "EXPOSURE",
      cve: "CVE-1",
      releaseId: "nw-gateway@3.1",
      statement: "affected",
      evidenceIds: ["e1"],
      counterEvidenceIds: [],
      status: "accepted",
      confidence: "high",
    },
  ],
  evidence: [
    {
      id: "e1",
      kind: "CODE",
      subject: {},
      source: {},
      excerpt: "x",
      reliability: "high",
      simulated: false,
      fallbackUsed: false,
    },
  ],
  verdicts: [],
  decisions: [
    {
      releaseId: "nw-gateway@3.1",
      decision: "REPORTABLE_CANDIDATE",
      ruleRow: 1,
      rationale: "r",
      severeIncidentFlag: true,
    },
  ],
  reports: [],
  plan: null,
  cve: "CVE-1",
  scenario: "log4shell",
  mode: "live",
  matrix: [
    {
      releaseId: "nw-gateway@3.1",
      productId: "nw-gateway",
      vex: "affected",
      decision: "REPORTABLE_CANDIDATE",
      rationale: "r",
      severeIncidentFlag: true,
    },
  ],
};

describe("replay gap delay", () => {
  const t0 = "2026-01-01T00:00:00.000Z";
  const t10m = "2026-01-01T00:10:00.000Z";

  it("caps long gaps at 1×", () => {
    expect(replayGapDelayMs(t0, t10m, 1)).toBe(REPLAY_MAX_GAP_MS_AT_1X);
  });

  it("scales cap with playback speed", () => {
    expect(replayGapDelayMs(t0, t10m, 2)).toBe(REPLAY_MAX_GAP_MS_AT_1X / 2);
    expect(replayGapDelayMs(t0, t10m, 4)).toBe(REPLAY_MAX_GAP_MS_AT_1X / 4);
  });

  it("preserves short gaps under the cap", () => {
    const t500ms = "2026-01-01T00:00:00.500Z";
    expect(replayGapDelayMs(t0, t500ms, 1)).toBe(500);
    expect(replayGapDelayMs(t0, t500ms, 2)).toBe(250);
  });

  it("first event has no wait", () => {
    expect(replayGapDelayMs(undefined, t0, 1)).toBe(0);
  });
});

describe("replay filter", () => {
  it("hides claims until claim.proposed", () => {
    const events: ChainEvent[] = [];
    const view = filterReplayPayload(events, snapshot, false);
    expect(view.claims).toHaveLength(0);
    expect(view.matrix[0]!.decision).toBeNull();
  });

  it("reveals claim and linked evidence after proposal", () => {
    const events: ChainEvent[] = [
      {
        seq: 1,
        at: "2026-01-01T00:00:00.000Z",
        agent: "investigator",
        kind: "claim.proposed",
        payload: { claimId: "c1", releaseId: "nw-gateway@3.1" },
      },
    ];
    const revealed = collectRevealedIds(events);
    expect(revealed.claimIds.has("c1")).toBe(true);
    const view = filterReplayPayload(events, snapshot, false);
    expect(view.claims).toHaveLength(1);
    expect(view.evidence).toHaveLength(1);
  });
});