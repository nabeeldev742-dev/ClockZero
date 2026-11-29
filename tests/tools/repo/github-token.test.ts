import { afterEach, describe, expect, it, vi } from "vitest";

import { getRepoMeta } from "@/lib/tools/repo/github";

describe("GitHub token fallback", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("a rejected GITHUB_TOKEN (401) falls back to unauthenticated for public repos", async () => {
    vi.stubEnv("GITHUB_TOKEN", "ghp_fakeToken123");
    const seenAuth: (string | undefined)[] = [];
    const fakeFetch = (async (_url: string, init?: RequestInit) => {
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      seenAuth.push(auth);
      if (auth) return new Response('{"message":"Bad credentials"}', { status: 401 });
      return Response.json({ name: "app", private: false, size: 10, default_branch: "main" });
    }) as typeof fetch;

    const { meta } = await getRepoMeta("o", "app", fakeFetch);
    expect(meta.default_branch).toBe("main");
    expect(seenAuth).toEqual(["Bearer ghp_fakeToken123", undefined]);
  });
});
