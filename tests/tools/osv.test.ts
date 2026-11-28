import { describe, expect, it } from "vitest";

import { MemoryIntelCache } from "@/lib/infra/cache";
import { createToolDeps } from "@/lib/tools/deps";
import { createMemoryEvidenceSink } from "@/lib/tools/memory-sink";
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