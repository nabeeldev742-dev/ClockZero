import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isRelevantFile } from "@/lib/tools/repo/filter";
import { alignToManaged, applyManaged, mergeComponents } from "@/lib/tools/repo/intake";
import { parseManifests } from "@/lib/tools/repo/manifests";
import { extractTarGz } from "@/lib/tools/repo/tar";

const FIXTURE = join(
  process.cwd(),
  "tests",
  "fixtures",
  "repo",
  "log4shell-vulnerable-app.tgz",
);

function direct(files: Parameters<typeof parseManifests>[0]) {
  return parseManifests(files).direct;
}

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
    const { direct, excludedDevOrTest } = parseManifests([
      { path: "pom.xml", content: pom },
    ]);
    const junit = direct.find((d) => d.name.includes("junit-jupiter"));
    expect(junit?.version).toBe("5.8.1");
    expect(excludedDevOrTest).toHaveLength(0);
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
    const deps = direct([{ path: "build.gradle", content: gradle }]);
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
    const deps = direct([{ path: "package-lock.json", content: lock }]);
    expect(deps.some((d) => d.name === "lodash" && d.version === "4.17.21")).toBe(
      true,
    );
  });

  it("package.json range becomes null version", () => {
    const pkg = JSON.stringify({ dependencies: { express: "^4.13.4" } });
    const deps = direct([{ path: "package.json", content: pkg }]);
    const ex = deps.find((d) => d.name === "express");
    expect(ex?.version).toBeNull();
    expect(ex?.declared).toBe("^4.13.4");
  });

  it("requirements and go.mod", () => {
    const req = "requests==2.28.0\nflask>=2.0";
    const go = "module example.com/foo\nrequire github.com/gin-gonic/gin v1.9.0\n";
    const deps = direct([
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
    const deps = direct(files);
    const log4j = deps.find((d) =>
      d.name.includes("spring-boot-starter-log4j2"),
    );
    expect(log4j?.version).toBe("2.6.1");
    expect(log4j?.line).toBe(19);
    const web = deps.find((d) => d.name.includes("spring-boot-starter-web"));
    expect(web?.version).toBe("2.6.1");
  });

  it("excludes npm devDependencies and lockfile dev packages", () => {
    const pkg = JSON.stringify({
      dependencies: { express: "4.18.0" },
      devDependencies: { eslint: "8.0.0" },
    });
    const fromPkg = parseManifests([{ path: "package.json", content: pkg }]);
    expect(fromPkg.direct.some((d) => d.name === "express")).toBe(true);
    expect(fromPkg.excludedDevOrTest.some((d) => d.name === "eslint")).toBe(true);

    const lock = JSON.stringify({
      packages: {
        "node_modules/eslint": { version: "8.0.0", dev: true },
        "node_modules/lodash": { version: "4.17.21" },
      },
    });
    const fromLock = parseManifests([
      { path: "package-lock.json", content: lock },
    ]);
    expect(fromLock.excludedDevOrTest.some((d) => d.name === "eslint")).toBe(
      true,
    );
    expect(fromLock.direct.some((d) => d.name === "lodash")).toBe(true);
  });

  it("excludes gradle test configurations", () => {
    const gradle = `
dependencies {
  implementation 'com.example:app:1.0'
  testImplementation 'org.junit.jupiter:junit-jupiter:5.8.1'
}
`;
    const result = parseManifests([{ path: "build.gradle", content: gradle }]);
    expect(result.direct.some((d) => d.name === "com.example:app")).toBe(true);
    expect(
      result.excludedDevOrTest.some((d) =>
        d.name.includes("junit-jupiter"),
      ),
    ).toBe(true);
  });

  it("excludes gradle test configurations written with parentheses", () => {
    const gradle = `
dependencies {
  implementation('com.example:app:1.0')
  testImplementation('org.mockito:mockito-core:4.0.0')
  testRuntimeOnly("org.junit.platform:junit-platform-launcher:1.8.1")
}
`;
    const result = parseManifests([{ path: "build.gradle", content: gradle }]);
    expect(result.direct.map((d) => d.name)).toEqual(["com.example:app"]);
    expect(result.excludedDevOrTest.map((d) => d.name).sort()).toEqual([
      "org.junit.platform:junit-platform-launcher",
      "org.mockito:mockito-core",
    ]);
  });

  it("excludes maven test and provided scopes", () => {
    const pom = `
<project>
  <dependencies>
    <dependency>
      <groupId>com.example</groupId>
      <artifactId>app</artifactId>
      <version>1.0</version>
    </dependency>
    <dependency>
      <groupId>org.junit.jupiter</groupId>
      <artifactId>junit-jupiter</artifactId>
      <version>5.8.1</version>
      <scope>test</scope>
    </dependency>
    <dependency>
      <groupId>javax.servlet</groupId>
      <artifactId>javax.servlet-api</artifactId>
      <version>4.0.1</version>
      <scope>provided</scope>
    </dependency>
  </dependencies>
</project>`;
    const result = parseManifests([{ path: "pom.xml", content: pom }]);
    expect(result.direct.some((d) => d.name === "com.example:app")).toBe(true);
    expect(result.excludedDevOrTest).toHaveLength(2);
  });
});
describe("per-file Spring Boot versions and BOM alignment", () => {
  it("keeps Maven and Gradle Spring Boot versions apart (spring-petclinic@d381fb6)", () => {
    const pom = `<project><parent><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-parent</artifactId><version>2.6.6</version></parent>
<dependencies><dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-starter-web</artifactId></dependency></dependencies></project>`;
    const gradle = `plugins { id 'org.springframework.boot' version '2.6.2' }
dependencies { implementation 'org.springframework.boot:spring-boot-starter-web' }`;
    const { direct, springBootByFile } = parseManifests([
      { path: "pom.xml", content: pom },
      { path: "build.gradle", content: gradle },
    ]);
    expect(springBootByFile).toEqual({ "pom.xml": "2.6.6", "build.gradle": "2.6.2" });
    const web = (file: string) =>
      direct.find((d) => d.file === file && d.name.endsWith("spring-boot-starter-web"))?.version;
    expect(web("pom.xml")).toBe("2.6.6");
    expect(web("build.gradle")).toBe("2.6.2");
  });

  it("alignToManaged: the BOM's version wins and one entry per package remains", () => {
    const out = alignToManaged(
      [
        { ecosystem: "maven", name: "org.springframework:spring-beans", version: "5.3.17", relation: "indirect", via: ["a", "b"] },
        { ecosystem: "maven", name: "org.springframework:spring-beans", version: "5.3.18", relation: "indirect", via: ["c"] },
        { ecosystem: "npm", name: "lodash", version: "4.17.20", relation: "direct", via: ["lodash"] },
      ],
      new Map([["org.springframework:spring-beans", "5.3.18"], ["lodash", "9.9.9"]]),
    );
    expect(out.filter((r) => r.name.endsWith("spring-beans")).map((r) => r.version)).toEqual(["5.3.18"]);
    expect(out.find((r) => r.name === "lodash")?.version).toBe("4.17.20");
  });
});

describe("intake merge and managed versions", () => {
  it("a component with a build-file line beats the GitHub SBOM copy", () => {
    const purl = "pkg:maven/org.apache.struts/struts2-core@2.5";
    const base = { purl, ecosystem: "maven" as const, name: "org.apache.struts:struts2-core", version: "2.5" };
    const [only] = mergeComponents([
      [{ ...base, source: "github-sbom", via: [] }],
      [{ ...base, source: "manifest", file: "pom.xml", line: 40, via: ["org.apache.struts:struts2-core"] }],
    ]);
    expect(only?.file).toBe("pom.xml");
  });
  it("applyManaged fills versionless Maven deps from the BOM only", () => {
    const deps = applyManaged(
      [
        { ecosystem: "maven", name: "org.webjars:bootstrap", version: null, file: "pom.xml", line: 3 },
        { ecosystem: "maven", name: "x:unknown", version: null, file: "pom.xml", line: 4 },
      ],
      new Map([["org.webjars:bootstrap", "5.1.3"]]),
    );
    expect(deps.map((d) => d.version)).toEqual(["5.1.3", null]);
  });
});

describe("package-lock v1", () => {
  it("reads nested dependencies, dev flag and real line numbers", () => {
    const lock = JSON.stringify(
      {
        lockfileVersion: 1,
        dependencies: {
          systeminformation: { version: "4.34.15" },
          mocha: { version: "8.0.0", dev: true },
          express: { version: "4.17.1", dependencies: { qs: { version: "6.7.0" } } },
        },
      },
      null,
      2,
    );
    const { direct, excludedDevOrTest } = parseManifests([{ path: "package-lock.json", content: lock }]);
    const si = direct.find((d) => d.name === "systeminformation");
    expect(si?.version).toBe("4.34.15");
    expect(si?.line).toBeGreaterThan(1);
    expect(direct.find((d) => d.name === "qs")?.version).toBe("6.7.0");
    expect(excludedDevOrTest.map((d) => d.name)).toEqual(["mocha"]);
  });
});

describe("gradle version variables", () => {
  it("resolves ext.*, ext {} and gradle.properties variables (spring-petclinic@e870b18)", () => {
    const gradle = `ext.webjarsBootstrapVersion = "5.1.3"
ext { fa = '4.7.0' }
dependencies {
  runtimeOnly "org.webjars.npm:bootstrap:\${webjarsBootstrapVersion}"
  runtimeOnly "org.webjars.npm:font-awesome:$fa"
  implementation "com.x:y:\${fromProps}"
  implementation "com.x:z:\${undefinedVar}"
}`;
    const { direct } = parseManifests([
      { path: "build.gradle", content: gradle },
      { path: "gradle.properties", content: "fromProps=1.2.3\n" },
    ]);
    const v = (n: string) => direct.find((d) => d.name === n)?.version;
    expect(v("org.webjars.npm:bootstrap")).toBe("5.1.3");
    expect(v("org.webjars.npm:font-awesome")).toBe("4.7.0");
    expect(v("com.x:y")).toBe("1.2.3");
    expect(v("com.x:z")).toBeNull();
  });
});
