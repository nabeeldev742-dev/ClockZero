import { describe, expect, it } from "vitest";

import { toolCallPlainLabel } from "@/lib/shared/agent-workflow";

describe("toolCallPlainLabel", () => {
  it("formats read_file", () => {
    expect(
      toolCallPlainLabel("read_file", { path: "src/main/pom.xml" }),
    ).toBe("Read file pom.xml");
  });

  it("formats fetch_kev", () => {
    expect(toolCallPlainLabel("fetch_kev")).toBe(
      "Checked CISA exploited list",
    );
  });
});