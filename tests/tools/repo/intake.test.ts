import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { MemoryIntelCache } from "@/lib/infra/cache";
import { intakeRepo } from "@/lib/tools/repo/intake";

const SHA = "c962aabb31a6af0a77f0e9bbc7100e175c7c04e1";
const TARBALL = readFileSync(
  join(process.cwd(), "tests", "fixtures", "repo", "log4shell-vulnerable-app.tgz"),
);
const META = JSON.parse(
  readFileSync(
    join(process.cwd(), "tests", "fixtures", "repo", "repo-meta.json"),
    "utf8",
  ),
);
const DEPSDEV = readFileSync(
  join(
    process.cwd(),
    "tests",
    "fixtures",
    "repo",
    "depsdev-spring-boot-starter-log4j2-2.6.1.json",
  ),
  "utf8",
);

describe("intakeRepo", () => {
  it("end-to-end with injected fetch", async () => {
    const fetchFn = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/tarball/")) {
        return new Response(TARBALL, {
          headers: { "Content-Type": "application/x-gzip" },
        });
      }
      if (url.includes("/commits/")) {
        return new Response(JSON.stringify({ sha: SHA }));
      }
      if (url.includes("/repos/christophetd/log4shell-vulnerable-app")) {
        if (url.includes("/dependency-graph/sbom")) {
          return new Response(JSON.stringify({ sbom: { packages: [] } }));
        }
        return new Response(JSON.stringify(META));
      }
      if (
        url.includes("api.deps.dev") &&
        url.includes("spring-boot-starter-log4j2")
      ) {
        return new Response(DEPSDEV);
      }
      if (url.includes("api.deps.dev")) {
        return new Response(JSON.stringify({ nodes: [], edges: [] }));
      }
      return new Response("not found", { status: 404 });
    }) as typeof fetch;

    const result = await intakeRepo(
      {
        url: "https://github.com/christophetd/log4shell-vulnerable-app",
      },
      { fetch: fetchFn, cache: new MemoryIntelCache() },
    );

    expect(result.sha).toBe(SHA);
    expect(result.releases).toHaveLength(1);
    const comps = result.releases[0]!.components;
    const log4j = comps.find((c) =>
      c.purl.includes("log4j-core@2.14.1"),
    );
    expect(log4j).toBeDefined();
    expect(log4j?.file).toBe("build.gradle");
    expect(
      log4j?.via.some((v) => v.includes("spring-boot-starter-log4j2")),
    ).toBe(true);
  });
});