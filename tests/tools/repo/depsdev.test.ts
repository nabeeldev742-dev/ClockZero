import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { mapDepsDevResponse } from "@/lib/tools/repo/depsdev";
import type { DirectDep } from "@/lib/tools/repo/types";

const FIXTURE = join(
  process.cwd(),
  "tests",
  "fixtures",
  "repo",
  "depsdev-spring-boot-starter-log4j2-2.6.1.json",
);

describe("depsdev mapping", () => {
  const data = JSON.parse(readFileSync(FIXTURE, "utf8"));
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
});