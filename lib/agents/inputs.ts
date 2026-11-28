export type CoordinatorInput = {
  cve: string;
  alertSummary: string;
  portfolioSummary: string;
  runStateSummary: string;
  triggers: string[];
};

export type IntelInput = {
  cve: string;
  releaseIds: string[];
};

export type InvestigatorInput = {
  cve: string;
  releaseId: string;
  claimsAndEvidence: string;
  supplierAdvisory: string;
};

export type VerifierInput = {
  cve: string;
  releaseId: string;
  componentPurl: string;
  contextNotes: string;
};

export type ReportingInput = {
  cve: string;
  hasReportableRelease: boolean;
  acceptedClaimsBlock: string;
  decisionsBlock: string;
  clocksBlock: string;
  fleetBlock: string;
};

export type AuditorInput = {
  scope: "claims" | "report_sentences";
  items: { id: string; text: string }[];
  evidenceExcerpts: string;
};