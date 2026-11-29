import { describe, expect, it } from "vitest";

import { affectedPrefixes } from "@/lib/engine/repo-alert";

describe("affectedPrefixes", () => {
  it("CVE records without affected packages give nothing (so fetchCveAlert must follow aliases)", () => {
    expect(
      affectedPrefixes({
        id: "CVE-2021-44228",
        aliases: ["GHSA-jfh8-c2jp-5v3q"],
      }),
    ).toEqual([]);
  });

  it("maps a GHSA record's affected packages to purl prefixes", () => {
    expect(
      affectedPrefixes({
        id: "GHSA-jfh8-c2jp-5v3q",
        affected: [
          {
            package: {
              ecosystem: "Maven",
              name: "org.apache.logging.log4j:log4j-core",
            },
          },
          { package: { ecosystem: "npm", name: "express" } },
          {
            package: {
              purl: "pkg:maven/org.springframework/spring-beans@5.3.15",
            },
          },
        ],
      }),
    ).toEqual([
      "pkg:maven/org.apache.logging.log4j/log4j-core",
      "pkg:npm/express",
      "pkg:maven/org.springframework/spring-beans",
    ]);
  });
});
