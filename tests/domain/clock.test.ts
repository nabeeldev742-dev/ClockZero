import { describe, expect, it } from "vitest";

import { compute } from "@/lib/domain/clock";

describe("clock.compute UTC", () => {
  it("+24h and +72h", () => {
    const awareness = "2026-11-01T12:00:00.000Z";
    const out = compute(awareness);
    expect(out.earlyWarningDue).toBe("2026-11-02T12:00:00.000Z");
    expect(out.notificationDue).toBe("2026-11-04T12:00:00.000Z");
    expect(out.finalReportDue).toBeUndefined();
  });

  it("+14 days after fix", () => {
    const out = compute("2026-01-15T00:00:00.000Z", "2026-01-20T00:00:00.000Z");
    expect(out.finalReportDue).toBe("2026-02-03T00:00:00.000Z");
  });

  it("fix already available before awareness → 14 days from awareness, never before the early warning", () => {
    const out = compute("2026-11-28T10:00:00.000Z", "2026-06-02T00:00:00.000Z");
    expect(out.finalReportDue).toBe("2026-12-12T10:00:00.000Z");
  });

  it("month boundary", () => {
    const out = compute("2026-01-31T12:00:00.000Z");
    expect(out.earlyWarningDue).toBe("2026-02-01T12:00:00.000Z");
  });

  it("year boundary", () => {
    const out = compute("2025-12-31T23:00:00.000Z");
    expect(out.notificationDue).toBe("2026-01-03T23:00:00.000Z");
  });
});