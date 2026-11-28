import { describe, expect, it } from "vitest";

import { CreateRunBody } from "@/lib/shared/api";

describe("CreateRunBody", () => {
  it("accepts demo scenario body", () => {
    const parsed = CreateRunBody.safeParse({
      scenario: "log4shell",
      mode: "replay",
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts repo live body", () => {
    const parsed = CreateRunBody.safeParse({
      mode: "live",
      repoUrl: "https://github.com/christophetd/log4shell-vulnerable-app",
      cve: "CVE-2021-44228",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects bad CVE and URL", () => {
    expect(
      CreateRunBody.safeParse({
        mode: "live",
        repoUrl: "https://gitlab.com/o/r",
        cve: "CVE-2021",
      }).success,
    ).toBe(false);
  });
});