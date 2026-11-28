import { describe, expect, it } from "vitest";

import { applyRepoEarlyExitPlan } from "@/lib/engine/step";
import { overRunSpendCap, runSpendCapUsd } from "@/lib/engine/spend";

describe("repo early exit", () => {
  it("skips investigator, verifier and reporting plan steps", () => {
    const plan = applyRepoEarlyExitPlan([
      {
        id: "ps-1",
        agent: "intel",
        releaseIds: [],
        task: "a",
        reason: "b",
        status: "done",
      },
      {
        id: "ps-2",
        agent: "investigator",
        releaseIds: ["r@1"],
        task: "c",
        reason: "d",
        status: "pending",
      },
      {
        id: "ps-3",
        agent: "verifier",
        releaseIds: ["r@1"],
        task: "e",
        reason: "f",
        status: "pending",
      },
      {
        id: "ps-4",
        agent: "reporting",
        releaseIds: [],
        task: "g",
        reason: "h",
        status: "pending",
      },
    ]);
    expect(plan?.find((s) => s.agent === "investigator")?.status).toBe(
      "skipped",
    );
    expect(plan?.find((s) => s.agent === "verifier")?.status).toBe("skipped");
    expect(plan?.find((s) => s.agent === "reporting")?.status).toBe("skipped");
    expect(plan?.find((s) => s.agent === "intel")?.status).toBe("done");
  });

  it("per-run spend cap defaults to $1", () => {
    expect(runSpendCapUsd()).toBe(1);
    expect(overRunSpendCap(0.5)).toBe(false);
    expect(overRunSpendCap(1)).toBe(true);
  });
});