import { describe, expect, it } from "vitest";

import { toolsFor } from "@/lib/tools/registry";

describe("toolsFor", () => {
  it("auditor has no code or network tools", () => {
    const names = toolsFor("auditor");
    expect(names).toEqual([]);
  });

  it("intel has network tools not code", () => {
    const names = toolsFor("intel");
    expect(names).toContain("osv.query");
    expect(names).not.toContain("code.read");
  });
});