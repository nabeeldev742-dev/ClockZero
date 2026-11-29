import { describe, expect, it } from "vitest";

import { deterministicVex } from "@/lib/domain/vex";

describe("deterministicVex branches", () => {
  it("!packagePresent → component_not_present", () => {
    const out = deterministicVex({
      packagePresent: false,
      hasE1: false,
      hasE2: false,
      earlierReleaseOfSameProductHasE1: false,
    });
    expect(out).toMatchObject({
      vex: "not_affected",
      justification: "component_not_present",
    });
  });

  it("packagePresent && !hasE1 && earlier E1 → fixed", () => {
    const out = deterministicVex({
      packagePresent: true,
      hasE1: false,
      hasE2: true,
      earlierReleaseOfSameProductHasE1: true,
    });
    expect(out).toMatchObject({ vex: "fixed" });
  });

  it("packagePresent && !hasE1 && no earlier E1 → vulnerable_code_not_present", () => {
    const out = deterministicVex({
      packagePresent: true,
      hasE1: false,
      hasE2: true,
      earlierReleaseOfSameProductHasE1: false,
    });
    expect(out).toMatchObject({
      vex: "not_affected",
      justification: "vulnerable_code_not_present",
    });
  });

  it("hasE1 && !hasE2 → under_investigation (no E2 statement)", () => {
    const out = deterministicVex({
      packagePresent: true,
      hasE1: true,
      hasE2: false,
      earlierReleaseOfSameProductHasE1: false,
    });
    expect(out).toMatchObject({
      vex: "under_investigation",
    });
    if (typeof out === "object" && "statement" in out) {
      expect(out.statement).toContain("no evidence of active exploitation");
    }
  });

  it("hasE1 && hasE2 → investigate", () => {
    expect(
      deterministicVex({
        packagePresent: true,
        hasE1: true,
        hasE2: true,
        earlierReleaseOfSameProductHasE1: false,
      }),
    ).toBe("investigate");
  });
});

/** §16.3 engine-set VEX rows for Scenario A (log4shell). */
describe("golden engine VEX — Scenario A", () => {
  const cases = [
    {
      release: "nw-gateway@3.2",
      input: {
        packagePresent: true,
        hasE1: false,
        hasE2: true,
        earlierReleaseOfSameProductHasE1: true,
      },
      vex: "fixed" as const,
    },
    {
      release: "nw-servicetool@1.5",
      input: {
        packagePresent: false,
        hasE1: false,
        hasE2: true,
        earlierReleaseOfSameProductHasE1: false,
      },
      vex: "not_affected" as const,
      justification: "component_not_present" as const,
    },
    {
      release: "nw-portal@2.0",
      input: {
        packagePresent: false,
        hasE1: false,
        hasE2: true,
        earlierReleaseOfSameProductHasE1: false,
      },
      vex: "not_affected" as const,
      justification: "component_not_present" as const,
    },
    {
      release: "nw-portal@2.1",
      input: {
        packagePresent: false,
        hasE1: false,
        hasE2: true,
        earlierReleaseOfSameProductHasE1: false,
      },
      vex: "not_affected" as const,
      justification: "component_not_present" as const,
    },
  ] as const;

  it.each(cases)("$release", (row) => {
    const out = deterministicVex(row.input);
    const expected: Record<string, unknown> = { vex: row.vex };
    if ("justification" in row && row.justification) {
      expected.justification = row.justification;
    }
    expect(out).toMatchObject(expected);
  });
});

/** §16.3 engine-set VEX rows for Scenario B. */
describe("golden engine VEX — Scenario B", () => {
  it("nw-portal@2.0 — under_investigation without E2", () => {
    const out = deterministicVex({
      packagePresent: true,
      hasE1: true,
      hasE2: false,
      earlierReleaseOfSameProductHasE1: false,
    });
    expect(out).toMatchObject({ vex: "under_investigation" });
  });

  it("nw-portal@2.1 — fixed when 2.0 had E1", () => {
    const out = deterministicVex({
      packagePresent: true,
      hasE1: false,
      hasE2: false,
      earlierReleaseOfSameProductHasE1: true,
    });
    expect(out).toMatchObject({ vex: "fixed" });
  });

  it("gateway line — component_not_present", () => {
    const out = deterministicVex({
      packagePresent: false,
      hasE1: false,
      hasE2: false,
      earlierReleaseOfSameProductHasE1: false,
    });
    expect(out).toMatchObject({
      vex: "not_affected",
      justification: "component_not_present",
    });
  });
});
describe("deterministicVex with an incomplete bill of materials", () => {
  const base = { hasE1: false, hasE2: true, earlierReleaseOfSameProductHasE1: false };
  it("not found + gaps → under_investigation (absence not proven)", () => {
    const out = deterministicVex({ ...base, packagePresent: false, bomGaps: ["a:b: no exact version (pom.xml:9)"] });
    expect(out).toMatchObject({ vex: "under_investigation" });
    expect(out !== "investigate" && out.statement).toContain("not proven");
  });
  it("not found + no gaps → component_not_present", () => {
    expect(deterministicVex({ ...base, packagePresent: false, bomGaps: [] })).toMatchObject({
      vex: "not_affected",
      justification: "component_not_present",
    });
  });
});
