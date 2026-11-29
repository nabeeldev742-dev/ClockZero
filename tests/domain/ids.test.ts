import { describe, expect, it } from "vitest";

import {
  formatClaimId,
  formatEvidenceId,
  isUuid,
  parseClaimId,
  parseEvidenceId,
} from "@/lib/shared/ids";

describe("ids", () => {
  it("formats and parses evidence ids", () => {
    expect(formatEvidenceId(1)).toBe("EV-0001");
    expect(parseEvidenceId("EV-0042")).toBe(42);
    expect(parseEvidenceId("bad")).toBeNull();
  });

  it("formats and parses claim ids", () => {
    expect(formatClaimId(3)).toBe("CL-0003");
    expect(parseClaimId("CL-0003")).toBe(3);
  });

  it("uuid check", () => {
    expect(isUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
  });
});