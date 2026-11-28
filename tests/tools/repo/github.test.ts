import { describe, expect, it } from "vitest";

import { GithubRepoError, parseRepoUrl } from "@/lib/tools/repo/github";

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
});