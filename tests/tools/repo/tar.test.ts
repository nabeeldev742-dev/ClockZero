import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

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

function padTarBlock(buf: Buffer): Buffer {
  const rem = buf.length % 512;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(512 - rem)]);
}

function tarHeader(opts: {
  name: string;
  typeflag: string;
  size: number;
}): Buffer {
  const h = Buffer.alloc(512);
  h.write(opts.name, 0, Math.min(opts.name.length, 100), "utf8");
  h.write(
    opts.size.toString(8).padStart(11, "0") + "\0",
    124,
    12,
    "ascii",
  );
  h.write("0", 136, 1, "ascii");
  h.write(opts.typeflag, 156, 1, "ascii");
  let sum = 0;
  for (let i = 0; i < 512; i++) sum += h[i]!;
  h.write(sum.toString(8).padStart(6, "0") + "\0 ", 148, 8, "ascii");
  return h;
}

function buildPaxTarGz(longPath: string, content: string): Buffer {
  const paxValue = ` path=${longPath}\n`;
  let len = Buffer.byteLength(paxValue, "utf8") + 10;
  let record = `${len}${paxValue}`;
  while (Buffer.byteLength(record, "utf8") !== len) {
    len = Buffer.byteLength(record, "utf8");
    record = `${len}${paxValue}`;
  }
  const paxBody = padTarBlock(Buffer.from(record, "utf8"));
  const parts: Buffer[] = [
    tarHeader({ name: "././@PaxHeader", typeflag: "x", size: record.length }),
    paxBody,
    tarHeader({
      name: longPath.slice(0, 100),
      typeflag: "0",
      size: Buffer.byteLength(content, "utf8"),
    }),
    padTarBlock(Buffer.from(content, "utf8")),
    Buffer.alloc(512),
  ];
  return gzipSync(Buffer.concat(parts));
}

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

  it("returns archive too large when gunzip exceeds cap", () => {
    const payload = Buffer.alloc(201_000_000, 0);
    const gz = gzipSync(payload, { level: 1 });
    const result = extractTarGz(gz);
    expect(result.error).toBe("archive too large");
    expect(result.files).toHaveLength(0);
  });

  it("applies pax path longer than 100 characters", () => {
    const inner =
      "src/main/java/com/example/very/deep/nested/package/name/ThatExceedsOneHundredCharactersInTotalLength/Application.java";
    const longPath = `repo-tarball-prefix/${inner}`;
    expect(longPath.length).toBeGreaterThan(100);
    const gz = buildPaxTarGz(longPath, "class Application {}");
    const { files } = extractTarGz(gz);
    const match = files.find((f) => f.path.endsWith("Application.java"));
    expect(match?.path).toBe(inner);
  });
});