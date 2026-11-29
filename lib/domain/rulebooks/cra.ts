import type { Decision, VexStatus } from "@/lib/shared/schemas";

export type DecisionInput = {
  e2: boolean;
  vex: VexStatus | null;
  e4: boolean;
};

export type DecisionOutput = {
  decision: Decision;
  ruleRow: number;
  rationale: string;
  severeIncidentFlag: boolean;
};

export const CRA_DEADLINES = {
  earlyWarningHours: 24,
  notificationHours: 72,
  finalReportDaysAfterFix: 14,
} as const;

export const CRA_REPORT_KINDS = [
  "early_warning",
  "notification",
  "user_advisory",
] as const;

type RuleRow = {
  row: number;
  matches: (input: DecisionInput) => boolean;
  decision: Decision;
  rationale: string;
  severeIncidentFlag: boolean | "e4";
};

export const CRA_RULES: RuleRow[] = [
  {
    row: 1,
    matches: (i) => i.vex === "not_affected" && i.e4,
    decision: "CONFLICT",
    rationale: "Simulated product exploitation conflicts with not_affected VEX.",
    severeIncidentFlag: false,
  },
  {
    row: 2,
    matches: (i) => i.e2 && i.vex === "affected",
    decision: "REPORTABLE_CANDIDATE",
    rationale: "Active exploitation and affected VEX — CRA reporting candidate.",
    severeIncidentFlag: "e4",
  },
  {
    row: 3,
    matches: (i) => !i.e2 && i.vex === "affected" && i.e4,
    decision: "REPORTABLE_CANDIDATE",
    rationale: "Product exploitation with affected VEX even without global E2 gate.",
    severeIncidentFlag: true,
  },
  {
    row: 4,
    matches: (i) => i.e2 && i.vex === "under_investigation" && !i.e4,
    decision: "NEEDS_HUMAN_DECISION",
    rationale: "Exploitation known; exposure still under investigation.",
    severeIncidentFlag: false,
  },
  {
    row: 5,
    matches: (i) => i.e2 && i.vex === "not_affected" && !i.e4,
    decision: "NOT_REPORTABLE_CONTESTED",
    rationale: "Global exploitation but release marked not_affected — legal review.",
    severeIncidentFlag: false,
  },
  {
    row: 6,
    matches: (i) => i.vex === "fixed" && !i.e4,
    decision: "NOT_REPORTABLE",
    rationale: "Fix already ships on this release.",
    severeIncidentFlag: false,
  },
  {
    row: 7,
    matches: (i) => i.e2 && i.vex === null && !i.e4,
    decision: "NEEDS_HUMAN_DECISION",
    rationale: "Exploitation known; exposure not yet assessed.",
    severeIncidentFlag: false,
  },
  {
    row: 8,
    matches: (i) => !i.e2 && !i.e4,
    decision: "NOT_REPORTABLE",
    rationale: "No active exploitation gate — normal vulnerability handling.",
    severeIncidentFlag: false,
  },
];