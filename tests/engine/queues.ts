import type { RecordedLlmTurn } from "../fixtures/llm/transport";

export function queueFromTurns(turns: RecordedLlmTurn[]) {
  let i = 0;
  return async () => {
    const turn = turns[i++];
    if (!turn) throw new Error(`LLM fixture queue exhausted at ${i}`);
    return turn;
  };
}

export const NO_FALSE_ALARM_STRUCTURED: RecordedLlmTurn[] = [
  {
    text: JSON.stringify({
      steps: [
        {
          agent: "intel",
          releaseIds: [],
          task: "intel sweep",
          reason: "Establish E1/E2",
        },
        {
          agent: "auditor",
          releaseIds: [],
          task: "audit intel claims",
          reason: "Validate intel",
        },
        {
          agent: "reporting",
          releaseIds: [],
          task: "user advisory only",
          reason: "No reportable release",
        },
        {
          agent: "auditor",
          releaseIds: [],
          task: "audit report sentences",
          reason: "Validate report",
        },
      ],
      rationale: "Scenario B pipeline",
    }),
    inputTokens: 10,
    outputTokens: 10,
  },
  {
    text: JSON.stringify({
      claims: [
        {
          type: "COMPONENT_PRESENT",
          releaseId: "nw-portal@2.0",
          cve: "CVE-2024-29041",
          statement: "express 4.17.1 matches alert CVE via OSV.",
          evidenceIds: ["EV-SBOM-P20", "EV-OSV-P20"],
          counterEvidenceIds: [],
          openQuestions: [],
          confidence: "high",
        },
      ],
      releaseSummaries: [
        { releaseId: "nw-portal@2.0", summary: "Express 4.17.1 present; not in KEV." },
      ],
    }),
    inputTokens: 10,
    outputTokens: 20,
  },
  {
    text: JSON.stringify({
      verdicts: [{ targetId: "CL-0001", verdict: "accepted", reason: "Evidence OK" }],
    }),
    inputTokens: 5,
    outputTokens: 5,
  },
  {
    text: JSON.stringify({
      reports: [
        {
          kind: "user_advisory",
          sentences: [
            {
              id: "S-1",
              text: "Normal vulnerability handling for portal 2.0.",
              claimIds: ["CL-0001"],
            },
          ],
        },
      ],
    }),
    inputTokens: 10,
    outputTokens: 10,
  },
  {
    text: JSON.stringify({
      verdicts: [{ targetId: "S-1", verdict: "accepted", reason: "Cites accepted claim" }],
    }),
    inputTokens: 5,
    outputTokens: 5,
  },
];

export const LOG4SHELL_STRUCTURED: RecordedLlmTurn[] = [
  ...NO_FALSE_ALARM_STRUCTURED.slice(0, 1).map((t) => ({
    ...t,
    text: JSON.stringify({
      steps: [
        { agent: "intel", releaseIds: [], task: "intel", reason: "intel" },
        { agent: "auditor", releaseIds: [], task: "audit intel claims", reason: "audit" },
        {
          agent: "investigator",
          releaseIds: ["nw-gateway@3.1"],
          task: "exposure gateway 3.1",
          reason: "E1+E2",
        },
        {
          agent: "auditor",
          releaseIds: [],
          task: "audit exposure claims",
          reason: "audit exposure",
        },
        {
          agent: "investigator",
          releaseIds: ["nw-servicetool@1.4"],
          task: "exposure servicetool 1.4",
          reason: "E1+E2",
        },
        { agent: "auditor", releaseIds: [], task: "audit exposure claims", reason: "audit" },
        {
          agent: "verifier",
          releaseIds: ["nw-gateway@3.1"],
          task: "remediation",
          reason: "fix",
        },
        { agent: "auditor", releaseIds: [], task: "audit remediation claims", reason: "audit" },
        { agent: "reporting", releaseIds: [], task: "draft reports", reason: "reports" },
        { agent: "auditor", releaseIds: [], task: "audit report sentences", reason: "audit" },
      ],
      rationale: "Scenario A",
    }),
  })),
  {
    text: JSON.stringify({
      claims: [
        {
          type: "KNOWN_EXPLOITED",
          cve: "CVE-2021-44228",
          statement: "CVE-2021-44228 is listed in CISA KEV (global exploitation).",
          evidenceIds: ["EV-KEV-1"],
          counterEvidenceIds: [],
          openQuestions: [],
          confidence: "high",
        },
        {
          type: "COMPONENT_PRESENT",
          releaseId: "nw-gateway@3.1",
          cve: "CVE-2021-44228",
          statement: "log4j-core 2.14.1 matches alert CVE.",
          evidenceIds: ["EV-SBOM-G31", "EV-OSV-G31"],
          counterEvidenceIds: [],
          openQuestions: [],
          confidence: "high",
        },
        {
          type: "COMPONENT_PRESENT",
          releaseId: "nw-servicetool@1.4",
          cve: "CVE-2021-44228",
          statement: "log4j-core present on 1.4.",
          evidenceIds: ["EV-SBOM-ST14", "EV-OSV-G31"],
          counterEvidenceIds: [],
          openQuestions: [],
          confidence: "high",
        },
      ],
      releaseSummaries: [{ releaseId: "nw-gateway@3.1", summary: "log4j on gateway fleet" }],
    }),
    inputTokens: 20,
    outputTokens: 40,
  },
  {
    text: JSON.stringify({
      verdicts: [
        { targetId: "CL-0001", verdict: "accepted", reason: "KEV wording OK" },
        { targetId: "CL-0002", verdict: "accepted", reason: "OSV match" },
        { targetId: "CL-0003", verdict: "accepted", reason: "OSV match" },
      ],
    }),
    inputTokens: 5,
    outputTokens: 10,
  },
  {
    text: JSON.stringify({
      claim: {
        type: "EXPOSURE",
        releaseId: "nw-gateway@3.1",
        cve: "CVE-2021-44228",
        statement: "JndiLookup reachable on gateway path.",
        vex: "affected",
        evidenceIds: ["EV-CODE-G31"],
        counterEvidenceIds: [],
        openQuestions: [],
        confidence: "high",
      },
    }),
    inputTokens: 10,
    outputTokens: 10,
  },
  {
    text: JSON.stringify({
      verdicts: [{ targetId: "CL-0008", verdict: "accepted", reason: "Code cited" }],
    }),
    inputTokens: 5,
    outputTokens: 5,
  },
  {
    text: JSON.stringify({
      claim: {
        type: "EXPOSURE",
        releaseId: "nw-servicetool@1.4",
        cve: "CVE-2021-44228",
        statement: "Inline mitigations block exploit path.",
        vex: "not_affected",
        justification: "inline_mitigations_already_exist",
        evidenceIds: ["EV-CODE-G31"],
        counterEvidenceIds: [],
        openQuestions: [],
        confidence: "medium",
      },
    }),
    inputTokens: 10,
    outputTokens: 10,
  },
  {
    text: JSON.stringify({
      verdicts: [{ targetId: "CL-0009", verdict: "accepted", reason: "OK" }],
    }),
    inputTokens: 5,
    outputTokens: 5,
  },
  {
    text: JSON.stringify({
      claim: {
        type: "REMEDIATION",
        releaseId: "nw-gateway@3.1",
        cve: "CVE-2021-44228",
        statement: "Upgrade log4j-core to 2.17.1.",
        evidenceIds: ["EV-OSV-REM"],
        counterEvidenceIds: [],
        openQuestions: [],
        confidence: "high",
      },
      targetPurl: "pkg:maven/org.apache.logging.log4j/log4j-core@2.17.1",
      changeSummary: "Bump log4j-core",
      verification: {
        V1_advisory_rescan: "pass",
        V2_build: "not_verified",
        V3_regression: "not_verified",
        V4_fleet_rollout: "not_verified",
      },
      openQuestions: [],
    }),
    inputTokens: 10,
    outputTokens: 15,
  },
  {
    text: JSON.stringify({
      verdicts: [{ targetId: "CL-0010", verdict: "accepted", reason: "V1 pass" }],
    }),
    inputTokens: 5,
    outputTokens: 5,
  },
  {
    text: JSON.stringify({
      reports: [
        {
          kind: "early_warning",
          sentences: [{ id: "S-1", text: "SIMULATED fleet at risk.", claimIds: ["CL-0008"] }],
        },
        {
          kind: "notification",
          sentences: [{ id: "S-2", text: "CRA notification draft.", claimIds: ["CL-0008"] }],
        },
        {
          kind: "user_advisory",
          sentences: [{ id: "S-3", text: "Upgrade to gateway 3.2.", claimIds: ["CL-0010"] }],
        },
      ],
    }),
    inputTokens: 10,
    outputTokens: 20,
  },
  {
    text: JSON.stringify({
      verdicts: [
        { targetId: "S-1", verdict: "accepted", reason: "ok" },
        { targetId: "S-2", verdict: "accepted", reason: "ok" },
        { targetId: "S-3", verdict: "accepted", reason: "ok" },
      ],
    }),
    inputTokens: 5,
    outputTokens: 5,
  },
];

export const STUB_TOOL_LOOP = async () => ({
  text: "Tool loop complete.",
  steps: [],
  ledger: [{ id: "EV-CODE-G31", tool: "code_read", input: {} }],
  inputTokens: 1,
  outputTokens: 1,
});