import { describe, expect, it } from "vitest";

import {
  allReleasesInExactlyOneBucket,
  buildCsafVex,
} from "@/lib/domain/csaf";

describe("buildCsafVex — Scenario A snapshot", () => {
  const releases = [
    {
      releaseId: "nw-gateway@3.1",
      productId: "nw-gateway",
      productName: "NW-Gateway",
      version: "3.1",
      vex: "affected" as const,
    },
    {
      releaseId: "nw-gateway@3.2",
      productId: "nw-gateway",
      productName: "NW-Gateway",
      version: "3.2",
      vex: "fixed" as const,
    },
    {
      releaseId: "nw-servicetool@1.4",
      productId: "nw-servicetool",
      productName: "NW-ServiceTool",
      version: "1.4",
      vex: "not_affected" as const,
      justification: "inline_mitigations_already_exist" as const,
    },
    {
      releaseId: "nw-servicetool@1.5",
      productId: "nw-servicetool",
      productName: "NW-ServiceTool",
      version: "1.5",
      vex: "not_affected" as const,
      justification: "component_not_present" as const,
    },
    {
      releaseId: "nw-portal@2.0",
      productId: "nw-portal",
      productName: "NW-Portal",
      version: "2.0",
      vex: "not_affected" as const,
      justification: "component_not_present" as const,
    },
    {
      releaseId: "nw-portal@2.1",
      productId: "nw-portal",
      productName: "NW-Portal",
      version: "2.1",
      vex: "not_affected" as const,
      justification: "component_not_present" as const,
    },
  ];

  const productIds = releases.map(
    (r) => `vendor:nordwerk/${r.productId}:${r.version}`,
  );

  const doc = buildCsafVex({
    documentId: "clockzero-log4shell-vex",
    publisherName: "Nordwerk Heizsysteme GmbH (fictional)",
    vendor: "nordwerk",
    cve: "CVE-2021-44228",
    title: "VEX for CVE-2021-44228",
    currentRevisionDate: "2026-11-28T10:00:00.000Z",
    initialRevisionDate: "2026-11-28T10:00:00.000Z",
    releases,
  });

  it("matches snapshot", () => {
    expect(doc).toMatchSnapshot();
  });

  it("every release in exactly one bucket", () => {
    expect(allReleasesInExactlyOneBucket(doc, productIds)).toBe(true);
  });

  it("tracking status is draft", () => {
    expect(doc.document.tracking.status).toBe("draft");
  });
});