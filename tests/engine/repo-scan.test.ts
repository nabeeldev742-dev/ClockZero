import { describe, expect, it } from "vitest";

import { buildFindings, cvesOf } from "@/lib/engine/repo-scan";
import type { IntakeComponent } from "@/lib/tools/repo/types";

const comp = (purl: string, file?: string): IntakeComponent =>
  ({ purl, ecosystem: "maven", name: purl, version: "1", source: "manifest", file, line: 1, via: [] }) as IntakeComponent;

describe("repo scan (free CVE discovery)", () => {
  it("cvesOf: id + aliases; bundler advisories also count CVEs named in text", () => {
    expect(cvesOf({ id: "GHSA-a", aliases: ["CVE-2021-44228"] })).toEqual(["CVE-2021-44228"]);
    expect(
      cvesOf({
        id: "GHSA-9qr9-h5gf-34mp",
        details: "tracked upstream as CVE-2025-55182",
        affected: [{ package: { ecosystem: "npm", name: "next" } }],
      }),
    ).toEqual(["CVE-2025-55182"]);
    expect(
      cvesOf({ id: "GHSA-x", details: "similar to CVE-2025-55182", affected: [{ package: { ecosystem: "npm", name: "lodash" } }] }),
    ).toEqual([]);
  });

  it("buildFindings: KEV CVEs become findings with locations; the rest are only counted", () => {
    const components = [comp("pkg:maven/a/log4j-core@2.14.1", "build.gradle"), comp("pkg:maven/a/other@1")];
    const vulns = new Map([
      ["GHSA-log4shell", { id: "GHSA-log4shell", aliases: ["CVE-2021-44228"], summary: "Log4Shell" }],
      ["GHSA-minor", { id: "GHSA-minor", aliases: ["CVE-2020-0001"] }],
    ]);
    const kev = new Map([["CVE-2021-44228", { dateAdded: "2021-12-10" }]]);
    const out = buildFindings(components, [["GHSA-log4shell", "GHSA-minor"], ["GHSA-minor"]], vulns, kev);
    expect(out.exploited).toHaveLength(1);
    expect(out.exploited[0]).toMatchObject({ cve: "CVE-2021-44228", kevDateAdded: "2021-12-10" });
    expect(out.exploited[0]!.packages[0]).toMatchObject({ purl: "pkg:maven/a/log4j-core@2.14.1", file: "build.gradle" });
    expect(out.otherKnownCves).toBe(1);
  });
});
