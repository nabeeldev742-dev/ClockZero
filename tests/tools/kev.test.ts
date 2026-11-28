import { describe, expect, it } from "vitest";

import { MemoryIntelCache } from "@/lib/infra/cache";
import { createToolDeps } from "@/lib/tools/deps";
import { kevLookup } from "@/lib/tools/kev";
import { createMemoryEvidenceSink } from "@/lib/tools/memory-sink";

describe("kev.lookup", () => {
  it("offline snapshot lists CVE-2021-44228", async () => {
    const deps = createToolDeps({
      offline: true,
      cache: new MemoryIntelCache(),
      sink: createMemoryEvidenceSink(),
    });
    const res = await kevLookup(deps, "CVE-2021-44228");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.listed).toBe(true);
      expect(res.fallbackUsed).toBe(true);
    }
  });

  it("CVE-2024-29041 absent in trimmed feed", async () => {
    const deps = createToolDeps({
      offline: true,
      cache: new MemoryIntelCache(),
      sink: createMemoryEvidenceSink(),
    });
    const res = await kevLookup(deps, "CVE-2024-29041");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.listed).toBe(false);
    }
  });
});