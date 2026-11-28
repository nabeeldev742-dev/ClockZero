import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  mapDepsDevResponse,
  parseDepsDevResponse,
  resolveTree,
} from "@/lib/tools/repo/depsdev";
import type { DirectDep } from "@/lib/tools/repo/types";

const FIXTURE = join(
  process.cwd(),
  "tests",
  "fixtures",
  "repo",
  "depsdev-spring-boot-starter-log4j2-2.6.1.json",
);

describe("depsdev mapping", () => {
  const data = parseDepsDevResponse(
    JSON.parse(readFileSync(FIXTURE, "utf8")),
  )!;
  const root: DirectDep = {
    ecosystem: "maven",
    name: "org.springframework.boot:spring-boot-starter-log4j2",
    version: "2.6.1",
    file: "build.gradle",
    line: 19,
  };

  it("includes log4j-core with via chain through starter", () => {
    const resolved = mapDepsDevResponse(data, root);
    const core = resolved.find((r) =>
      r.name.includes("log4j-core"),
    );
    expect(core?.version).toBe("2.14.1");
    expect(core?.via.some((v) => v.includes("spring-boot-starter-log4j2"))).toBe(
      true,
    );
  });

  it("defaults missing edges to empty array", () => {
    const slim = parseDepsDevResponse({
      nodes: data.nodes.slice(0, 3),
    });
    expect(slim?.edges).toEqual([]);
    expect(() => mapDepsDevResponse(slim!, root)).not.toThrow();
  });

  it("rejects invalid response and resolveTree falls back with warning", async () => {
    const warnings: string[] = [];
    const dep: DirectDep = {
      ecosystem: "npm",
      name: "lodash",
      version: "4.17.21",
      file: "package.json",
      line: 1,
    };
    const fetchFn = (async () =>
      new Response(JSON.stringify({ nodes: "bad" }))) as typeof fetch;
    const resolved = await resolveTree(dep, { fetch: fetchFn }, warnings);
    expect(warnings.some((w) => w.includes("deps.dev invalid"))).toBe(true);
    expect(resolved[0]?.name).toBe("lodash");
  });
});