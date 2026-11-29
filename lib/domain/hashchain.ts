import { createHash } from "node:crypto";

import type { ChainEvent } from "@/lib/shared/events";

export const GENESIS = "GENESIS";

export function canonicalJSON(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = sortKeys(obj[key]);
    }
    return sorted;
  }
  return value;
}

export type HashableEvent = Omit<ChainEvent, "prevHash" | "hash">;

export function hashEvent(prevHash: string, event: HashableEvent): string {
  const { seq, at, agent, kind, payload } = event;
  const body = canonicalJSON({ seq, at, agent, kind, payload });
  return createHash("sha256").update(prevHash + body).digest("hex");
}

export function chain(events: HashableEvent[]): ChainEvent[] {
  const out: ChainEvent[] = [];
  let prev = GENESIS;
  for (const event of events) {
    const hash = hashEvent(prev, event);
    out.push({ ...event, prevHash: prev, hash });
    prev = hash;
  }
  return out;
}

export function verifyChain(events: ChainEvent[]): {
  ok: boolean;
  brokenAtSeq?: number;
} {
  let prev = GENESIS;
  for (const event of events) {
    const expected = hashEvent(prev, {
      seq: event.seq,
      at: event.at,
      agent: event.agent,
      kind: event.kind,
      payload: event.payload,
    });
    if (event.prevHash !== prev || event.hash !== expected) {
      return { ok: false, brokenAtSeq: event.seq };
    }
    prev = expected;
  }
  return { ok: true };
}