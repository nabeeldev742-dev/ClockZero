import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isRelevantFile } from "@/lib/tools/repo/filter";
import { extractTarGz } from "@/lib/tools/repo/tar";

const FIXTURE = join(
  process.cwd(),
  "tests",
  "fixtures",
  "repo",
  "log4shell-vulnerable-app.tgz",
);

describe("extractTarGz", () => {
  const buf = readFileSync(FIXTURE);

  it("finds build.gradle and MainController with top folder stripped", () => {
    const { files } = extractTarGz(buf, {
      filter: (p) => isRelevantFile(p),
    });
    const paths = files.map((f) => f.path);
    expect(paths.some((p) => p.endsWith("build.gradle"))).toBe(true);
    expect(
      paths.some((p) =>
        p.includes("src/main/java") && p.endsWith("MainController.java"),
      ),
    ).toBe(true);
    expect(paths.every((p) => !p.includes(".."))).toBe(true);
    expect(paths.every((p) => !p.startsWith("/"))).toBe(true);
  });

  it("skips binary jar and png via filter", () => {
    const { files, skipped } = extractTarGz(buf, {
      filter: (p) => isRelevantFile(p),
    });
    const paths = files.map((f) => f.path);
    expect(paths.some((p) => p.includes("gradle-wrapper.jar"))).toBe(false);
    expect(paths.some((p) => p.endsWith(".png"))).toBe(false);
    expect(skipped.some((s) => s.reason === "filter" || s.reason === "binary"))
      .toBe(true);
  });

  it("respects caps", () => {
    const { files, skipped } = extractTarGz(buf, {
      filter: (p) => isRelevantFile(p),
      maxFiles: 3,
      maxFileBytes: 500,
      maxTotalBytes: 2000,
    });
    expect(files.length).toBeLessThanOrEqual(3);
    expect(skipped.some((s) => s.reason === "max_files")).toBe(true);
  });
});