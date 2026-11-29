import portfolio from "@/data/portfolio.json";

import { fleetEuSummary } from "./fleet-display";
import { sentenceReportSection } from "./room-view";
import type { ApiEventsPayload, ClaimView, ReportView } from "./ui-types";

export type EnisaFormField = {
  key: string;
  label: string;
  value: string;
  required: boolean;
  source: string;
};

export type EnisaForm = {
  stage: "early_warning" | "notification";
  fields: EnisaFormField[];
};

const DEMO_SCENARIOS = new Set(["log4shell", "no-false-alarm"]);

function cveAlias(cve: string): string {
  if (cve === "CVE-2021-44228") return "Log4Shell";
  return "";
}

function reportableReleaseIds(view: ApiEventsPayload): string[] {
  return view.decisions
    .filter((d) => d.decision === "REPORTABLE_CANDIDATE")
    .map((d) => d.releaseId);
}

function getReport(view: ApiEventsPayload, kind: ReportView["kind"]) {
  return view.reports.find((r) => r.kind === kind) ?? null;
}

function productNameForRelease(releaseId: string, view: ApiEventsPayload): string {
  if (view.repo) return view.repo.repo;
  const productId = releaseId.split("@")[0];
  const product = portfolio.products.find((p) => p.id === productId);
  return product?.name ?? productId ?? "Not determined";
}

function versionsAffected(view: ApiEventsPayload): string {
  const ids = reportableReleaseIds(view);
  if (ids.length === 0) return "Not determined";
  return ids
    .map((id) => {
      const [productId, ver] = id.split("@");
      if (view.repo && ver) return `${view.repo.repo} @ ${ver}`;
      return ver ? `${productId} ${ver}` : id;
    })
    .join("; ");
}

function field(
  key: string,
  label: string,
  value: string,
  source: string,
  required = false,
): EnisaFormField {
  return {
    key,
    label,
    value,
    required: required || value === "Not determined",
    source,
  };
}

function manufacturer(view: ApiEventsPayload): EnisaFormField {
  if (view.repo) {
    return field(
      "manufacturer",
      "Manufacturer",
      view.repo.owner,
      "GitHub repository owner",
    );
  }
  if (DEMO_SCENARIOS.has(view.scenario)) {
    return field(
      "manufacturer",
      "Manufacturer",
      portfolio.org.name,
      "scenario configuration (fictional demo)",
    );
  }
  return field(
    "manufacturer",
    "Manufacturer",
    "Not determined",
    "run configuration",
    true,
  );
}

function shortSummary(view: ApiEventsPayload): EnisaFormField {
  const ew = getReport(view, "early_warning");
  const s = ew?.sentences[0];
  if (!s) {
    return field(
      "short_summary",
      "Short summary",
      "Not determined",
      "early warning draft (missing)",
      true,
    );
  }
  return field(
    "short_summary",
    "Short summary",
    s.text,
    `early warning draft sentence ${s.id} (${s.claimIds.join(", ")})`,
  );
}

function awareness(view: ApiEventsPayload): EnisaFormField {
  const at = view.run.clocks?.awarenessAt;
  if (at) {
    return field(
      "awareness_at",
      "Date/time the manufacturer became aware",
      at,
      "CRA clock (awareness confirmed)",
    );
  }
  return field(
    "awareness_at",
    "Date/time the manufacturer became aware",
    "Not confirmed yet",
    "CRA clock not started",
    true,
  );
}

function activelyExploited(view: ApiEventsPayload): EnisaFormField {
  const kevClaim = view.claims.find(
    (c) => c.type === "KNOWN_EXPLOITED" && c.status === "accepted",
  );
  if (!kevClaim) {
    return field(
      "actively_exploited",
      "Actively exploited",
      "Not determined",
      "no accepted KNOWN_EXPLOITED claim",
      true,
    );
  }
  const evidence = kevClaim.evidenceIds.length
    ? kevClaim.evidenceIds.join(", ")
    : "claim text";
  return field(
    "actively_exploited",
    "Actively exploited",
    `Yes — ${kevClaim.statement}`,
    `accepted claim ${kevClaim.id} (${evidence})`,
  );
}

function memberStatesFromReports(view: ApiEventsPayload): {
  countries: string[];
  source: string;
} | null {
  for (const kind of ["early_warning", "notification"] as const) {
    const report = getReport(view, kind);
    if (!report) continue;
    for (const s of report.sentences) {
      if (!/fleet/i.test(s.text)) continue;
      const codes = [
        ...s.text.matchAll(/\b([A-Z]{2})\s+\d+/g),
      ]
        .map((m) => m[1])
        .filter((c): c is string => c != null);
      if (codes.length > 0) {
        return {
          countries: [...new Set(codes)].sort(),
          source: `${kind.replace("_", " ")} draft sentence ${s.id} (SIMULATED fleet)`,
        };
      }
    }
  }
  return null;
}

function memberStates(view: ApiEventsPayload): EnisaFormField {
  if (view.repo) {
    return field(
      "member_states",
      "Member States where the product is made available",
      "Not known",
      "repo run (no fleet evidence)",
    );
  }

  const fleet = fleetEuSummary(view.evidence, reportableReleaseIds(view));
  if (fleet.hasData && fleet.countries.length > 0) {
    return field(
      "member_states",
      "Member States where the product is made available",
      `${fleet.countries.join(", ")} (SIMULATED)`,
      "fleet data (SIMULATED)",
    );
  }

  const fromReport = memberStatesFromReports(view);
  if (fromReport) {
    return field(
      "member_states",
      "Member States where the product is made available",
      `${fromReport.countries.join(", ")} (SIMULATED)`,
      fromReport.source,
    );
  }

  if (DEMO_SCENARIOS.has(view.scenario)) {
    const countries = new Set<string>();
    for (const releaseId of reportableReleaseIds(view)) {
      const productId = releaseId.split("@")[0];
      const product = portfolio.products.find((p) => p.id === productId);
      for (const cc of product?.euMarkets ?? []) countries.add(cc);
    }
    if (countries.size > 0) {
      return field(
        "member_states",
        "Member States where the product is made available",
        `${[...countries].sort().join(", ")} (SIMULATED)`,
        "portfolio EU markets (SIMULATED)",
      );
    }
  }

  return field(
    "member_states",
    "Member States where the product is made available",
    "Not determined",
    "fleet data (SIMULATED)",
    true,
  );
}

function groupReport(
  report: ReportView,
  claims: ClaimView[],
): Record<"finding" | "exploitation" | "impact", string[]> {
  const out = { finding: [] as string[], exploitation: [] as string[], impact: [] as string[] };
  for (const s of report.sentences) {
    out[sentenceReportSection(s.claimIds, claims)].push(s.text);
  }
  return out;
}

function correctiveMeasures(view: ApiEventsPayload): EnisaFormField {
  const rem = view.claims.find(
    (c) => c.type === "REMEDIATION" && c.status === "accepted",
  );
  if (rem) {
    return field(
      "corrective_measures",
      "Corrective or mitigating measures taken/available",
      rem.statement,
      `accepted claim ${rem.id}`,
    );
  }
  const notif = getReport(view, "notification");
  const sentence = notif?.sentences.find((s) =>
    /corrective|remediation|upgrade/i.test(s.text),
  );
  if (sentence) {
    return field(
      "corrective_measures",
      "Corrective or mitigating measures taken/available",
      sentence.text,
      `notification draft sentence ${sentence.id}`,
    );
  }
  return field(
    "corrective_measures",
    "Corrective or mitigating measures taken/available",
    "Not determined",
    "no remediation claim or notification sentence",
    true,
  );
}

function userMeasures(view: ApiEventsPayload): EnisaFormField {
  const ua = getReport(view, "user_advisory");
  if (!ua) {
    return field(
      "user_measures",
      "Measures users can take",
      "Not determined",
      "user advisory draft (missing)",
      true,
    );
  }
  const sentences = ua.sentences.filter((s) =>
    /action required|upgrade|patch|mitigat|customers should/i.test(s.text),
  );
  if (sentences.length === 0) {
    return field(
      "user_measures",
      "Measures users can take",
      "Not determined",
      "user advisory draft",
      true,
    );
  }
  return field(
    "user_measures",
    "Measures users can take",
    sentences.map((s) => s.text).join(" "),
    `user advisory (${sentences.map((s) => s.id).join(", ")})`,
  );
}

export function buildEnisaForm(
  view: ApiEventsPayload,
  stage: "early_warning" | "notification",
): EnisaForm {
  const primary = reportableReleaseIds(view)[0];
  const productName = primary
    ? productNameForRelease(primary, view)
    : view.repo?.repo ?? "Not determined";

  const titleProduct = view.repo?.repo ?? productName;
  const alias = cveAlias(view.cve);
  const title = alias
    ? `${view.cve} (${alias}) in ${titleProduct}`
    : `${view.cve} in ${titleProduct}`;

  const fields: EnisaFormField[] = [
    field(
      "notification_type",
      "Notification type",
      "Actively exploited vulnerability",
      "CRA reporting stage",
    ),
    manufacturer(view),
    field(
      "product_name",
      "Product name",
      productName,
      view.repo ? "repository name" : "portfolio product name",
      productName === "Not determined",
    ),
    field(
      "product_versions",
      "Product version(s) affected",
      versionsAffected(view),
      "engine decisions (REPORTABLE_CANDIDATE)",
    ),
    field("title", "Title", title, "CVE and product metadata"),
    shortSummary(view),
    awareness(view),
    activelyExploited(view),
    memberStates(view),
  ];

  if (stage === "notification") {
    const notif = getReport(view, "notification");
    const sections = notif
      ? groupReport(notif, view.claims)
      : { finding: [], exploitation: [], impact: [] };

    fields.push(
      field(
        "general_nature",
        "General nature of the exploit and vulnerability",
        sections.exploitation.length > 0
          ? sections.exploitation.join(" ")
          : "Not determined",
        notif
          ? "notification draft (exploitation section)"
          : "notification draft (missing)",
        sections.exploitation.length === 0,
      ),
      field(
        "initial_assessment",
        "Initial assessment",
        sections.finding.length > 0
          ? sections.finding.join(" ")
          : "Not determined",
        "notification draft (affected releases and code-path finding)",
        sections.finding.length === 0,
      ),
      correctiveMeasures(view),
      userMeasures(view),
      field(
        "sensitivity",
        "Sensitivity of the information",
        "Normal — no restriction requested",
        "default (editable before submission)",
      ),
    );
  }

  return { stage, fields };
}

export function enisaFormAsText(form: EnisaForm): string {
  return form.fields.map((f) => `${f.label}: ${f.value}`).join("\n");
}