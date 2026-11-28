import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isRelevantFile } from "@/lib/tools/repo/filter";
import { parseManifests } from "@/lib/tools/repo/manifests";
import { extractTarGz } from "@/lib/tools/repo/tar";

const FIXTURE = join(
  process.cwd(),
  "tests",
  "fixtures",
  "repo",
  "log4shell-vulnerable-app.tgz",
);

describe("parseManifests", () => {
  it("parses pom with properties and Spring Boot parent", () => {
    const pom = `<?xml version="1.0"?>
<project>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>2.6.1</version>
  </parent>
  <properties><junit.version>5.8.1</junit.version></properties>
  <dependencies>
    <dependency>
      <groupId>org.junit.jupiter</groupId>
      <artifactId>junit-jupiter</artifactId>
      <version>${"$"}{junit.version}</version>
    </dependency>
  </dependencies>
</project>`;
    const deps = parseManifests([{ path: "pom.xml", content: pom }]);
    const junit = deps.find((d) => d.name.includes("junit-jupiter"));
    expect(junit?.version).toBe("5.8.1");
  });

  it("parses gradle plugin version and coordinates", () => {
    const gradle = `
plugins {
  id 'org.springframework.boot' version '2.6.1'
}
dependencies {
  implementation 'org.springframework.boot:spring-boot-starter-web'
}
`;
    const deps = parseManifests([{ path: "build.gradle", content: gradle }]);
    const web = deps.find((d) => d.name.includes("spring-boot-starter-web"));
    expect(web?.version).toBe("2.6.1");
  });

  it("package-lock v3 yields exact versions", () => {
    const lock = JSON.stringify({
      packages: {
        "": { version: "1.0.0" },
        "node_modules/lodash": { version: "4.17.21" },
      },
    });
    const deps = parseManifests([{ path: "package-lock.json", content: lock }]);
    expect(deps.some((d) => d.name === "lodash" && d.version === "4.17.21")).toBe(
      true,
    );
  });

  it("package.json range becomes null version", () => {
    const pkg = JSON.stringify({ dependencies: { express: "^4.13.4" } });
    const deps = parseManifests([{ path: "package.json", content: pkg }]);
    const ex = deps.find((d) => d.name === "express");
    expect(ex?.version).toBeNull();
    expect(ex?.declared).toBe("^4.13.4");
  });

  it("requirements and go.mod", () => {
    const req = "requests==2.28.0\nflask>=2.0";
    const go = "module example.com/foo\nrequire github.com/gin-gonic/gin v1.9.0\n";
    const deps = parseManifests([
      { path: "requirements.txt", content: req },
      { path: "go.mod", content: go },
    ]);
    expect(deps.find((d) => d.name === "requests")?.version).toBe("2.28.0");
    expect(deps.find((d) => d.name.includes("gin-gonic"))?.version).toBe("1.9.0");
  });

  it("fixture build.gradle lists log4j2 starter at line 19", () => {
    const buf = readFileSync(FIXTURE);
    const { files } = extractTarGz(buf, {
      filter: (p) => isRelevantFile(p),
    });
    const deps = parseManifests(files);
    const log4j = deps.find((d) =>
      d.name.includes("spring-boot-starter-log4j2"),
    );
    expect(log4j?.version).toBe("2.6.1");
    expect(log4j?.line).toBe(19);
    const web = deps.find((d) => d.name.includes("spring-boot-starter-web"));
    expect(web?.version).toBe("2.6.1");
  });
});