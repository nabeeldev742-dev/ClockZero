import { afterEach, describe, expect, it, vi } from "vitest";

import { MemoryIntelCache } from "@/lib/infra/cache";
import { createToolDeps } from "@/lib/tools/deps";
import { createMemoryEvidenceSink } from "@/lib/tools/memory-sink";
import { osvQuery } from "@/lib/tools/osv";

describe("timeout → snapshot", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses fallback when fetch fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException("Aborted", "AbortError");
      }),
    );

    const deps = createToolDeps({
      offline: false,
      cache: new MemoryIntelCache(),
      sink: createMemoryEvidenceSink(),
    });

    const res = await osvQuery(
      deps,
      ["pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1"],
      "CVE-2021-44228",
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.fallbackUsed).toBe(true);
  });
});