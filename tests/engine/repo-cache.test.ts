import { describe, expect, it } from "vitest";

import { createMemoryRunRepository } from "@/lib/engine/memory-repository";
import type { ScenarioConfig } from "@/lib/engine/scenario-types";

describe("repo result cache", () => {
  it("returns the same run for repo+sha+cve within 24h", async () => {
    const repo = createMemoryRunRepository();
    const config: ScenarioConfig = {
      kind: "repo",
      id: "o/r@abc1234",
      cve: "CVE-2021-44228",
      alertSummary: "x",
      supplierAdvisory: "",
      releaseIds: ["o/r@abc1234"],
      releases: [{ id: "o/r@abc1234", productId: "r", version: "abc1234" }],
      injectInc0007: false,
      vulnerablePackages: ["pkg:maven/org.apache.logging.log4j/log4j-core"],
      vulnerablePackage: "pkg:maven/org.apache.logging.log4j/log4j-core",
      components: {},
      repo: {
        owner: "o",
        repo: "r",
        sha: "a".repeat(40),
        permalinkBase: "https://github.com/o/r/blob/sha",
      },
    };
    const run = await repo.createRun({
      orgId: "nordwerk",
      scenario: config.id,
      cve: config.cve,
      mode: "live",
      config,
    });
    await repo.persistStep({
      runId: run.id,
      runPatch: { status: "awaiting_approval" },
      newEvidence: [],
      newClaims: [],
      claimPatches: [],
      newVerdicts: [],
      newDecisions: [],
      newReports: [],
      newEvents: [],
    });
    const hit = await repo.findRecentRepoRun?.({
      repoKey: "o/r",
      sha: config.repo!.sha,
      cve: config.cve,
      withinHours: 24,
    });
    expect(hit?.id).toBe(run.id);
  });
});