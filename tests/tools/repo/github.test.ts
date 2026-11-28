import { describe, expect, it } from "vitest";

import {
  GithubRepoError,
  downloadTarball,
  getDependencyGraphSbom,
  parseRepoUrl,
} from "@/lib/tools/repo/github";

describe("parseRepoUrl", () => {
  it("accepts owner/repo and tree ref", () => {
    expect(parseRepoUrl("https://github.com/christophetd/log4shell-vulnerable-app")).toEqual({
      owner: "christophetd",
      repo: "log4shell-vulnerable-app",
    });
    expect(
      parseRepoUrl(
        "https://github.com/o/r/tree/main",
      ),
    ).toEqual({ owner: "o", repo: "r", ref: "main" });
  });

  it("rejects invalid hosts and paths", () => {
    expect(() => parseRepoUrl("http://github.com/o/r")).toThrow(GithubRepoError);
    expect(() => parseRepoUrl("https://gitlab.com/o/r")).toThrow(GithubRepoError);
    expect(() =>
      parseRepoUrl("https://github.com/o/r/bad/extra/seg"),
    ).toThrow(GithubRepoError);
    expect(() =>
      parseRepoUrl("https://github.com/../r"),
    ).toThrow(GithubRepoError);
  });

  it("rejects owner or repo names that are only dots", () => {
    expect(() => parseRepoUrl("https://github.com/./name")).toThrow(
      GithubRepoError,
    );
    expect(() => parseRepoUrl("https://github.com/owner/..")).toThrow(
      GithubRepoError,
    );
    expect(() => parseRepoUrl("https://github.com/./..")).toThrow(
      GithubRepoError,
    );
  });
});

describe("downloadTarball", () => {
  it("rejects downloads over 60 MB by content-length", async () => {
    const fetchFn = (async () =>
      new Response("x", {
        headers: { "content-length": String(61 * 1024 * 1024) },
      })) as typeof fetch;
    await expect(
      downloadTarball("o", "r", "a".repeat(40), fetchFn),
    ).rejects.toMatchObject({ code: "too_large" });
  });

  it("rejects downloads over 60 MB by body size", async () => {
    const body = new Uint8Array(61 * 1024 * 1024);
    const fetchFn = (async () => new Response(body)) as typeof fetch;
    await expect(
      downloadTarball("o", "r", "a".repeat(40), fetchFn),
    ).rejects.toMatchObject({ code: "too_large" });
  });
});

describe("getDependencyGraphSbom", () => {
  it("builds components from SPDX purls in externalRefs", async () => {
    const sbom = {
      sbom: {
        packages: [
          {
            name: "ignored",
            versionInfo: "1.0.0",
            externalRefs: [
              {
                referenceType: "purl",
                referenceLocator: "pkg:npm/lodash@4.17.21",
              },
            ],
          },
          {
            externalRefs: [
              {
                referenceType: "purl",
                referenceLocator:
                  "pkg:maven/org.springframework.boot/spring-boot@2.6.1",
              },
            ],
          },
        ],
      },
    };
    const fetchFn = (async () =>
      new Response(JSON.stringify(sbom), { status: 200 })) as typeof fetch;
    const pkgs = await getDependencyGraphSbom("o", "r", fetchFn);
    expect(pkgs).toHaveLength(2);
    expect(pkgs[0]).toMatchObject({
      purl: "pkg:npm/lodash@4.17.21",
      ecosystem: "npm",
      name: "lodash",
      version: "4.17.21",
    });
    expect(pkgs[1]).toMatchObject({
      ecosystem: "maven",
      name: "org.springframework.boot:spring-boot",
      version: "2.6.1",
    });
  });
});