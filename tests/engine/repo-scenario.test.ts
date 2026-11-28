import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { intakeRepo } from "@/lib/tools/repo/intake";
import { MemoryIntelCache } from "@/lib/infra/cache";
import type { ScenarioConfig } from "@/lib/engine/scenario-types";
import { matchesVulnerablePackage, sbomPurls } from "@/lib/engine/scenario";

const FIXTURE = JSON.parse(
  readFileSync(
    join(process.cwd(), "tests", "fixtures", "repo", "repo-meta.json"),
    "utf8",
  ),
);

describe("repo scenario from intake fixture", () => {
  it("includes log4j-core purl prefix when configured", async () => {
    const TARBALL = readFileSync(
      join(
        process.cwd(),
        "tests",
        "fixtures",
        "repo",
        "log4shell-vulnerable-app.tgz",
      ),
    );
    const fetchFn = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/tarball/")) return new Response(TARBALL);
      if (url.includes("/commits/")) {
        return new Response(JSON.stringify({ sha: "c".repeat(40) }));
      }
      if (url.includes("/repos/")) {
        return new Response(JSON.stringify(FIXTURE));
      }
      if (url.includes("deps.dev") && url.includes("log4j2")) {
        return new Response(
          readFileSync(
            join(
              process.cwd(),
              "tests",
              "fixtures",
              "repo",
              "depsdev-spring-boot-starter-log4j2-2.6.1.json",
            ),
          ),
        );
      }
      if (url.includes("deps.dev")) {
        return new Response(JSON.stringify({ nodes: [], edges: [] }));
      }
      return new Response("{}", { status: 404 });
    }) as typeof fetch;

    const intake = await intakeRepo(
      { url: "https://github.com/christophetd/log4shell-vulnerable-app" },
      { fetch: fetchFn, cache: new MemoryIntelCache() },
    );
    const releaseId = intake.releases[0]!.id;
    const scenario: ScenarioConfig = {
      kind: "repo",
      id: "test",
      cve: "CVE-2021-44228",
      alertSummary: "test",
      supplierAdvisory: "",
      releaseIds: [releaseId],
      releases: [
        {
          id: releaseId,
          productId: "app",
          version: "1",
          path: "",
        },
      ],
      injectInc0007: false,
      vulnerablePackages: ["pkg:maven/org.apache.logging.log4j/log4j-core"],
      vulnerablePackage: "pkg:maven/org.apache.logging.log4j/log4j-core",
      components: { [releaseId]: intake.releases[0]!.components },
    };
    const purls = sbomPurls(scenario, releaseId);
    expect(
      purls.some((p) =>
        matchesVulnerablePackage(scenario, p),
      ),
    ).toBe(true);
    expect(purls.some((p) => p.includes("log4j-core"))).toBe(true);
  });
});