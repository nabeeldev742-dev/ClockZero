import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { buildEnisaForm } from "@/lib/shared/enisa-form";
import { filterReplayPayload } from "@/lib/shared/replay-filter";
import type { ReplayRecording } from "@/lib/shared/replay-types";
import type { ApiEventsPayload } from "@/lib/shared/ui-types";

function fieldMap(form: ReturnType<typeof buildEnisaForm>) {
  return Object.fromEntries(form.fields.map((f) => [f.key, f]));
}

describe("buildEnisaForm", () => {
  it("maps log4shell replay to early warning SRP fields", () => {
    const rec = JSON.parse(
      readFileSync(join(process.cwd(), "data/replays/log4shell.json"), "utf8"),
    ) as ReplayRecording;
    const view = filterReplayPayload(rec.events, rec.snapshot, true);

    const form = buildEnisaForm(view, "early_warning");
    const f = fieldMap(form);

    expect(f.product_versions?.value).toContain("nw-gateway 3.1");
    expect(f.member_states?.value).toMatch(/DE/);
    expect(f.member_states?.value).toContain("SIMULATED");
    expect(f.member_states?.source).toContain("SIMULATED");
    expect(f.actively_exploited?.value).toMatch(/^Yes —/);
    expect(f.manufacturer?.value).toContain("Nordwerk");
  });

  it("uses repo owner and unknown member states for repo runs", () => {
    const view: ApiEventsPayload = {
      events: [],
      run: {
        status: "awaiting_approval",
        spendUsd: 0,
        clocks: {
          awarenessAt: "2026-11-28T12:00:00.000Z",
          fixAvailableAt: null,
          deadlines: {
            earlyWarningDue: "2026-11-29T12:00:00.000Z",
            notificationDue: "2026-12-01T12:00:00.000Z",
          },
        },
      },
      claims: [
        {
          id: "CL-KEV",
          agent: "intel",
          type: "KNOWN_EXPLOITED",
          cve: "CVE-2021-44228",
          statement: "Listed in CISA KEV.",
          evidenceIds: ["EV-1"],
          counterEvidenceIds: [],
          status: "accepted",
          confidence: "high",
        },
      ],
      evidence: [],
      verdicts: [],
      decisions: [
        {
          releaseId: "log4shell-vulnerable-app@main",
          decision: "REPORTABLE_CANDIDATE",
          ruleRow: 1,
          rationale: "r",
          severeIncidentFlag: false,
        },
      ],
      reports: [
        {
          id: "r1",
          kind: "early_warning",
          status: "draft",
          bodyMd: "",
          sentences: [
            {
              id: "S1",
              text: "Early warning for CVE-2021-44228 in the scanned repository.",
              claimIds: ["CL-KEV"],
            },
          ],
        },
      ],
      plan: null,
      cve: "CVE-2021-44228",
      scenario: "live",
      mode: "live",
      matrix: [],
      repo: {
        owner: "christophetd",
        repo: "log4shell-vulnerable-app",
        sha: "abc1234",
        permalinkBase: "https://github.com/christophetd/log4shell-vulnerable-app/blob/abc1234",
      },
    };

    const form = buildEnisaForm(view, "early_warning");
    const f = fieldMap(form);

    expect(f.manufacturer?.value).toBe("christophetd");
    expect(f.member_states?.value).toBe("Not known");
  });

  it("flags missing awareness as required", () => {
    const view: ApiEventsPayload = {
      events: [],
      run: { status: "investigating", spendUsd: 0, clocks: null },
      claims: [],
      evidence: [],
      verdicts: [],
      decisions: [],
      reports: [],
      plan: null,
      cve: "CVE-2021-44228",
      scenario: "log4shell",
      mode: "live",
      matrix: [],
    };

    const f = fieldMap(buildEnisaForm(view, "early_warning"));
    expect(f.awareness_at?.value).toBe("Not confirmed yet");
    expect(f.awareness_at?.required).toBe(true);
  });
});