import { afterEach, describe, expect, it, vi } from "vitest";

import { MemoryIntelCache } from "@/lib/infra/cache";
import { createToolDeps } from "@/lib/tools/deps";
import { euvdLookup } from "@/lib/tools/euvd";
import { createMemoryEvidenceSink } from "@/lib/tools/memory-sink";

describe("euvd.lookup", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("HTTP 403 → unavailable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 403,
        json: async () => ({}),
      })),
    );

    const deps = createToolDeps({
      offline: false,
      cache: new MemoryIntelCache(),
      sink: createMemoryEvidenceSink(),
    });
    const res = await euvdLookup(deps, "CVE-2021-44228");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe("unavailable");
    }
  });

  it("offline → unavailable (no snapshot)", async () => {
    const deps = createToolDeps({
      offline: true,
      cache: new MemoryIntelCache(),
      sink: createMemoryEvidenceSink(),
    });
    const res = await euvdLookup(deps, "CVE-2021-44228");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe("unavailable");
  });
});