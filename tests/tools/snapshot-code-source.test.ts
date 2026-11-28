import { describe, expect, it } from "vitest";

import { createSnapshotCodeSource } from "@/lib/tools/code-source";

describe("SnapshotCodeSource", () => {
  const source = createSnapshotCodeSource({
    repoKey: "o/r",
    sha: "abc",
    releasePathPrefix: "app",
    permalinkBase: "https://github.com/o/r/blob/abc",
  });

  it("rejects path traversal and paths outside release prefix", async () => {
    expect((await source.resolvePath("rel@1", "../secrets.txt")).ok).toBe(
      false,
    );
    expect((await source.resolvePath("rel@1", "/etc/passwd")).ok).toBe(false);
    expect((await source.resolvePath("rel@1", "other/file.txt")).ok).toBe(
      false,
    );
  });
});