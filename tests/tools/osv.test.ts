import { describe, expect, it } from "vitest";

import { MemoryIntelCache } from "@/lib/infra/cache";
import { createToolDeps } from "@/lib/tools/deps";
import { createMemoryEvidenceSink } from "@/lib/tools/memory-sink";
import { withBundlers } from "@/lib/tools/bundled";
import { osvQuery, osvVuln, vulnMatchesCve } from "@/lib/tools/osv";

describe("osv parsers", () => {
  it("vulnMatchesCve via alias", () => {
    expect(
      vulnMatchesCve(
        { id: "GHSA-jfh8-c2jp-5v3q", aliases: ["CVE-2021-44228"] },
        "CVE-2021-44228",
      ),
    ).toBe(true);
  });

  it("offline querybatch uses snapshot", async () => {
    const deps = createToolDeps({
      cache: new MemoryIntelCache(),
      sink: createMemoryEvidenceSink(),
      offline: true,
    });
    const res = await osvQuery(
      deps,
      ["pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1"],
      "CVE-2021-44228",
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.fallbackUsed).toBe(true);
      expect(res.data[0]?.vulnIds.length).toBeGreaterThan(0);
    }
  });

  it("osv.query resolves alert-CVE matches itself (C1, offline)", async () => {
    const deps = createToolDeps({
      cache: new MemoryIntelCache(),
      sink: createMemoryEvidenceSink(),
      offline: true,
    });
    const log4j = await osvQuery(
      deps,
      [
        "pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1",
        "pkg:maven/org.apache.logging.log4j/log4j-core@2.17.1",
        "pkg:maven/ch.qos.logback/logback-classic@1.5.18",
      ],
      "CVE-2021-44228",
    );
    expect(log4j.ok).toBe(true);
    if (log4j.ok) {
      expect(log4j.data.map((r) => r.matchesAlertCve)).toEqual([true, false, false]);
      expect(log4j.data[0]?.alertAdvisoryIds).toEqual(["GHSA-jfh8-c2jp-5v3q"]);
      expect(log4j.data[1]?.otherVulnIds.length).toBeGreaterThan(0); // 2026 CVEs, informational
    }

    const express = await osvQuery(
      deps,
      ["pkg:npm/express@4.17.1", "pkg:npm/express@4.21.2"],
      "CVE-2024-29041",
    );
    expect(express.ok && express.data.map((r) => r.matchesAlertCve)).toEqual([true, false]);
  });

  it("offline vuln fixture", async () => {
    const deps = createToolDeps({
      offline: true,
      sink: createMemoryEvidenceSink(),
      cache: new MemoryIntelCache(),
    });
    const res = await osvVuln(deps, "GHSA-jfh8-c2jp-5v3q", "CVE-2021-44228");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(vulnMatchesCve(
        { id: res.data.id, aliases: res.data.aliases },
        "CVE-2021-44228",
      )).toBe(true);
    }
  });
});
describe("bundled copies (React2Shell in Next.js)", () => {
  const nextAdvisory = {
    id: "GHSA-9qr9-h5gf-34mp",
    summary: "Next.js is vulnerable to RCE in React flight protocol",
    details: "The issue is tracked upstream as CVE-2025-55182.",
    affected: [{ package: { ecosystem: "npm", name: "next" } }],
  };
  it("a bundler's advisory naming the CVE in its text matches", () => {
    expect(vulnMatchesCve(nextAdvisory, "CVE-2025-55182")).toBe(true);
  });
  it("text mention does NOT match for a non-bundler package", () => {
    expect(
      vulnMatchesCve({ ...nextAdvisory, affected: [{ package: { ecosystem: "npm", name: "lodash" } }] }, "CVE-2025-55182"),
    ).toBe(false);
  });
  it("withBundlers adds next for react-server-dom-webpack only", () => {
    expect(withBundlers(["pkg:npm/react-server-dom-webpack"])).toEqual(["pkg:npm/react-server-dom-webpack", "pkg:npm/next"]);
    expect(withBundlers(["pkg:npm/jquery"])).toEqual(["pkg:npm/jquery"]);
  });
});
