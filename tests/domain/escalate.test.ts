import { describe, expect, it } from "vitest";

import { escalate } from "@/lib/domain/decision";

describe("escalate", () => {
  it("returns ruleRow 0 NEEDS_HUMAN_DECISION", () => {
    const out = escalate("nw-gateway@3.1");
    expect(out.ruleRow).toBe(0);
    expect(out.decision).toBe("NEEDS_HUMAN_DECISION");
    expect(out.rationale).toContain("Re-plan limit");
  });
});