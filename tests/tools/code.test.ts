import { describe, expect, it } from "vitest";

import { createToolDeps } from "@/lib/tools/deps";
import { codeRead, codeSearch } from "@/lib/tools/code";
import { createMemoryEvidenceSink } from "@/lib/tools/memory-sink";

describe("code tool safety", () => {
  const deps = createToolDeps({ sink: createMemoryEvidenceSink() });

  it("rejects .. path", async () => {
    const res = await codeRead(
      deps,
      "nw-gateway@3.1",
      "../secrets.txt",
      1,
      5,
      "CVE-2021-44228",
    );
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toBe("invalid_input");
  });

  it("rejects backslash traversal", async () => {
    const res = await codeRead(
      deps,
      "nw-gateway@3.1",
      "..\\..\\package.json",
      1,
      5,
      "CVE-2021-44228",
    );
    expect(res.ok).toBe(false);
  });

  it("rejects absolute path", async () => {
    const res = await codeRead(
      deps,
      "nw-gateway@3.1",
      "C:\\Windows\\system.ini",
      1,
      5,
      "CVE-2021-44228",
    );
    expect(res.ok).toBe(false);
  });

  it("rejects other release folder", async () => {
    const res = await codeRead(
      deps,
      "nw-gateway@3.1",
      "../../nw-portal/2.0/server.js",
      1,
      5,
      "CVE-2021-44228",
    );
    expect(res.ok).toBe(false);
  });

  it("caps read at 80 lines", async () => {
    const res = await codeRead(
      deps,
      "nw-gateway@3.1",
      "src/main/java/de/nordwerk/gateway/DeviceNames.java",
      1,
      100,
      "CVE-2021-44228",
    );
    expect(res.ok).toBe(false);
  });

  it("search caps at 20 hits", async () => {
    const res = await codeSearch(deps, "nw-gateway@3.1", "a");
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.data.length).toBeLessThanOrEqual(20);
  });

  it("successful read returns evidence", async () => {
    const res = await codeRead(
      deps,
      "nw-gateway@3.1",
      "src/main/java/de/nordwerk/gateway/DeviceNames.java",
      1,
      12,
      "CVE-2021-44228",
    );
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.evidenceIds.length).toBe(1);
  });
});