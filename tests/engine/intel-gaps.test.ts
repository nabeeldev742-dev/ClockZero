import { describe, expect, it } from "vitest";

import { intelGaps } from "@/lib/engine/step";

const LOG4J = "pkg:maven/org.apache.logging.log4j/log4j-core";
const osvRows = JSON.stringify([
  { purl: `${LOG4J}@2.14.1`, matchesAlertCve: true },
  { purl: `${LOG4J}@2.17.1`, matchesAlertCve: false },
]);
const base = {
  releaseIds: ["nw-gateway@3.1", "nw-gateway@3.2"],
  vulnerablePackage: LOG4J,
  stepEvidence: [
    { kind: "OSV", excerpt: osvRows },
    { kind: "KEV", excerpt: JSON.stringify({ listed: true }) },
  ],
  incidents: [{ releaseId: "nw-gateway@3.1" }],
  existing: [],
};

describe("intelGaps", () => {
  it("flags every finding the tools returned but the answer omitted (the silent empty answer)", () => {
    expect(intelGaps({ ...base, proposed: [] })).toEqual([
      "COMPONENT_PRESENT for nw-gateway@3.1",
      "CVE-level KNOWN_EXPLOITED (KEV lists the CVE)",
      "PRODUCT_EXPLOITATION for nw-gateway@3.1 (incident present)",
    ]);
  });

  it("passes when the answer, or an earlier live claim, covers each finding", () => {
    expect(
      intelGaps({
        ...base,
        existing: [{ type: "KNOWN_EXPLOITED", status: "accepted" }],
        proposed: [
          { type: "COMPONENT_PRESENT", releaseId: "nw-gateway@3.1" },
          { type: "PRODUCT_EXPLOITATION", releaseId: "nw-gateway@3.1" },
        ],
      }),
    ).toEqual([]);
  });

  it("a rejected earlier claim does not count as coverage", () => {
    const gaps = intelGaps({
      ...base,
      existing: [{ type: "PRODUCT_EXPLOITATION", releaseId: "nw-gateway@3.1", status: "rejected" }],
      proposed: [
        { type: "COMPONENT_PRESENT", releaseId: "nw-gateway@3.1" },
        { type: "KNOWN_EXPLOITED" },
      ],
    });
    expect(gaps).toEqual(["PRODUCT_EXPLOITATION for nw-gateway@3.1 (incident present)"]);
  });

  it("no OSV match and KEV not listed → nothing expected (Scenario B's other releases)", () => {
    expect(
      intelGaps({
        ...base,
        stepEvidence: [
          { kind: "OSV", excerpt: JSON.stringify([{ purl: `${LOG4J}@2.17.1`, matchesAlertCve: false }]) },
          { kind: "KEV", excerpt: JSON.stringify({ listed: false }) },
        ],
        incidents: [],
        proposed: [],
      }),
    ).toEqual([]);
  });
});
