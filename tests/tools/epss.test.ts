import { describe, expect, it } from "vitest";

import { MemoryIntelCache } from "@/lib/infra/cache";
import { createToolDeps } from "@/lib/tools/deps";
import { epssScore } from "@/lib/tools/epss";
import { createMemoryEvidenceSink } from "@/lib/tools/memory-sink";

describe("epss.score", () => {
  it("parses offline snapshot", async () => {
    const deps = createToolDeps({
      offline: true,
      cache: new MemoryIntelCache(),
      sink: createMemoryEvidenceSink(),
    });
    const res = await epssScore(deps, "CVE-2021-44228");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.epss).toBeGreaterThan(0.9);
      expect(res.fallbackUsed).toBe(true);
    }
  });
});