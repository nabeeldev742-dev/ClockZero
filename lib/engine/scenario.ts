import { readFileSync } from "node:fs";
import { join } from "node:path";

import portfolio from "@/data/portfolio.json";

export type ScenarioId = "log4shell" | "no-false-alarm";

export type ScenarioConfig = {
  id: ScenarioId;
  cve: string;
  alertSummary: string;
  supplierAdvisory: string;
  releaseIds: string[];
  injectInc0007: boolean;
};

const ADVISORY_PATH = join(
  process.cwd(),
  "data",
  "advisories",
  "nordwerk-log4j-2021.json",
);

function loadAdvisoryExcerpt(): string {
  try {
    const raw = JSON.parse(readFileSync(ADVISORY_PATH, "utf8")) as {
      title?: string;
      summary?: string;
    };
    return `${raw.title ?? "Supplier advisory"}\n${raw.summary ?? ""}`.slice(
      0,
      2000,
    );
  } catch {
    return "Supplier advisory (demo)";
  }
}

const SCENARIOS: Record<ScenarioId, ScenarioConfig> = {
  log4shell: {
    id: "log4shell",
    cve: "CVE-2021-44228",
    alertSummary:
      "Critical RCE in Apache Log4j (Log4Shell). CISA KEV lists CVE-2021-44228.",
    supplierAdvisory: loadAdvisoryExcerpt(),
    releaseIds: portfolio.releases.map((r) => r.id),
    injectInc0007: true,
  },
  "no-false-alarm": {
    id: "no-false-alarm",
    cve: "CVE-2024-29041",
    alertSummary:
      "Express open redirect CVE-2024-29041. Not in CISA KEV; low EPSS.",
    supplierAdvisory:
      "Express advisory: open redirect in cookie parsing on older 4.x lines.",
    releaseIds: portfolio.releases.map((r) => r.id),
    injectInc0007: false,
  },
};

export function getScenario(id: string): ScenarioConfig {
  const key = id as ScenarioId;
  const cfg = SCENARIOS[key];
  if (!cfg) throw new Error(`Unknown scenario: ${id}`);
  return cfg;
}

export function portfolioSummary(): string {
  const lines = portfolio.releases.map(
    (r) =>
      `${r.id} (${portfolio.products.find((p) => p.id === r.productId)?.name})`,
  );
  return lines.join("; ");
}

export function productIdForRelease(releaseId: string): string {
  return releaseId.split("@")[0] ?? releaseId;
}

export function earlierReleasesOfProduct(releaseId: string): string[] {
  const productId = productIdForRelease(releaseId);
  const rel = portfolio.releases.find((r) => r.id === releaseId);
  if (!rel) return [];
  return portfolio.releases
    .filter(
      (r) =>
        r.productId === productId &&
        r.releasedAt < rel.releasedAt &&
        r.id !== releaseId,
    )
    .map((r) => r.id);
}

export function buildInc0007(releaseId: string, reportedAt: string) {
  return {
    id: "INC-0007",
    simulated: true,
    releaseId,
    summary:
      "SIMULATED incident: outbound LDAP from gateway with jndi lookup pattern.",
    reportedAt,
  };
}