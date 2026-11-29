import { afterEach, describe, expect, it, vi } from "vitest";

import { getRepoMeta } from "@/lib/tools/repo/github";

describe("malformed GITHUB_TOKEN", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("a multi-line / prefixed token is never sent (no header error, no leak)", async () => {
    vi.stubEnv("GITHUB_TOKEN", "abc123\nGITHUB_TOKEN=abc123");
    const seenAuth: (string | undefined)[] = [];
    const fakeFetch = (async (_url: string, init?: RequestInit) => {
      seenAuth.push((init?.headers as Record<string, string> | undefined)?.Authorization);
      return Response.json({ name: "app", private: false, size: 10, default_branch: "main" });
    }) as typeof fetch;
    const { meta } = await getRepoMeta("o", "app", fakeFetch);
    expect(meta.name).toBe("app");
    expect(seenAuth).toEqual([undefined]);
  });
});
