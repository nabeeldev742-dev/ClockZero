import { describe, expect, it } from "vitest";

import {
  allReleasesInExactlyOneBucket,
  buildCsafVex,
  hasCsaf2RequiredFields,
} from "@/lib/domain/csaf";
import { csafFromSnapshot } from "@/lib/engine/csaf-export";
import type { RunSnapshot } from "@/lib/engine/types";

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
    publisherNamespace: "https://example.com/nordwerk",
    vendor: "nordwerk",
    cve: "CVE-2021-44228",
    title: "VEX for CVE-2021-44228",
    alertSummary: "Critical RCE in Apache Log4j (Log4Shell).",
    currentRevisionDate: "2026-11-28T10:00:00.000Z",
    initialRevisionDate: "2026-11-28T10:00:00.000Z",
    threats: [
      {
        category: "impact",
        details: "Vulnerable Log4j reachable in production.",
        product_ids: ["vendor:nordwerk/nw-gateway:3.1"],
      },
    ],
    remediations: [
      {
        category: "vendor_fix",
        details: "Upgrade log4j-core to 2.17.1",
        product_ids: ["vendor:nordwerk/nw-gateway:3.2"],
      },
      {
        category: "none_available",
        details: "Fixed version not yet determined.",
        product_ids: ["vendor:nordwerk/nw-gateway:3.1"],
      },
    ],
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

  it("has CSAF 2.0 required fields", () => {
    expect(hasCsaf2RequiredFields(doc)).toBe(true);
    expect(doc.document.csaf_version).toBe("2.0");
    expect(doc.document.publisher.namespace).toBe(
      "https://example.com/nordwerk",
    );
  });

  it("not_affected flags use CSAF justification labels", () => {
    const flags = doc.vulnerabilities[0]?.flags ?? [];
    const labels = flags.map((f) => f.label);
    expect(labels).toContain("component_not_present");
    expect(labels).toContain("inline_mitigations_already_exist");
  });
});

describe("csafFromSnapshot — repo publisher", () => {
  const snapshot = {
    run: {
      id: "00000000-0000-4000-8000-000000000001",
      orgId: "nordwerk",
      scenario: "repo-scan",
      cve: "CVE-2024-0001",
      config: {
        kind: "repo" as const,
        id: "repo-scan",
        cve: "CVE-2024-0001",
        alertSummary: "Test alert",
        supplierAdvisory: "",
        releaseIds: ["l4rm4nd/cve-hub@main"],
        releases: [
          {
            id: "l4rm4nd/cve-hub@main",
            productId: "l4rm4nd/cve-hub",
            version: "abc1234",
          },
        ],
        injectInc0007: false,
        vulnerablePackages: [],
        vulnerablePackage: "",
        components: {},
        repo: {
          owner: "l4rm4nd",
          repo: "cve-hub",
          sha: "abc1234deadbeef",
          permalinkBase: "https://github.com/l4rm4nd/cve-hub",
        },
      },
      mode: "live" as const,
      status: "awaiting_approval" as const,
      awarenessAt: "2026-11-28T12:00:00.000Z",
      fixAvailableAt: null,
      plan: null,
      triggers: [],
      replanCounts: {},
      stepCount: 1,
      spendUsd: 0,
      lockUntil: null,
      investigatorDone: {},
      createdAt: "2026-11-28T12:00:00.000Z",
    },
    events: [],
    evidence: [],
    claims: [
      {
        id: "CL-0001",
        agent: "investigator",
        type: "EXPOSURE",
        cve: "CVE-2024-0001",
        releaseId: "l4rm4nd/cve-hub@main",
        statement: "Affected.",
        vex: "not_affected",
        justification: "component_not_present",
        evidenceIds: [],
        counterEvidenceIds: [],
        openQuestions: [],
        confidence: "high",
        status: "accepted",
      },
    ],
    verdicts: [],
    decisions: [],
    reports: [],
  } satisfies RunSnapshot;

  it("uses repo owner as publisher", () => {
    const doc = csafFromSnapshot(snapshot);
    expect(doc.document.publisher.name).toBe("l4rm4nd");
    expect(doc.document.publisher.namespace).toBe("https://github.com/l4rm4nd");
    expect(doc.document.publisher.name).not.toMatch(/Nordwerk/i);
  });
});