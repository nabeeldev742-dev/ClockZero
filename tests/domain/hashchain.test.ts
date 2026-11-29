import { describe, expect, it } from "vitest";

import {
  chain,
  GENESIS,
  hashEvent,
  verifyChain,
  type HashableEvent,
} from "@/lib/domain/hashchain";
import type { EventKind } from "@/lib/shared/events";

const base = (seq: number, at: string, payload: Record<string, unknown>): HashableEvent => ({
  seq,
  at,
  agent: "engine",
  kind: "decision.changed" as EventKind,
  payload,
});

describe("hashchain", () => {
  it("valid chain verifies", () => {
    const events = chain([
      base(1, "2026-11-28T10:00:00.000Z", { releaseId: "a" }),
      base(2, "2026-11-28T10:00:01.000Z", { releaseId: "b" }),
    ]);
    expect(verifyChain(events).ok).toBe(true);
    expect(events[0]?.prevHash).toBe(GENESIS);
  });

  it("tampered payload breaks at seq", () => {
    const events = chain([base(1, "2026-11-28T10:00:00.000Z", { x: 1 })]);
    const tampered = [{ ...events[0]!, payload: { x: 2 } }];
    const result = verifyChain(tampered);
    expect(result.ok).toBe(false);
    expect(result.brokenAtSeq).toBe(1);
  });

  it("tampered at breaks", () => {
    const events = chain([base(1, "2026-11-28T10:00:00.000Z", { x: 1 })]);
    const tampered = [{ ...events[0]!, at: "2026-11-28T10:00:00.001Z" }];
    expect(verifyChain(tampered).brokenAtSeq).toBe(1);
  });

  it("wrong order breaks", () => {
    const a = chain([base(1, "2026-11-28T10:00:00.000Z", { a: 1 })])[0]!;
    const b = chain([base(2, "2026-11-28T10:00:01.000Z", { b: 1 })])[0]!;
    expect(verifyChain([b, a]).ok).toBe(false);
  });

  it("JSON round-trip of at still verifies", () => {
    const at = "2026-11-28T10:00:00.000Z";
    const ev = base(1, at, { note: "db" });
    const hashed = hashEvent(GENESIS, ev);
    const parsed = JSON.parse(JSON.stringify({ ...ev, at })) as HashableEvent;
    expect(hashEvent(GENESIS, parsed)).toBe(hashed);
  });
});