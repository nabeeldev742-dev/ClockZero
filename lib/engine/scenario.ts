import { readFileSync } from "node:fs";
import { join } from "node:path";

import fleet from "@/data/fleet.json";
import portfolio from "@/data/portfolio.json";

import type { RunRow } from "./types";
import type { ScenarioConfig, ScenarioId } from "./scenario-types";

export type { ScenarioConfig, ScenarioId, ScenarioRelease } from "./scenario-types";

const DEMO_IDS: ScenarioId[] = ["log4shell", "no-false-alarm"];

/** The fictional supplier note (§9.5): planted twist, its claim is contradicted by the prod log4j2.xml. */
function loadSupplierNote(): string {
  try {
    return readFileSync(
      join(process.cwd(), "data", "advisories", "supplier-note-nw-gateway.md"),
      "utf8",
    ).slice(0, 2000);
  } catch {
    return "No supplier advisory available.";
  }
}

function demoReleases() {
  return portfolio.releases.map((r) => ({
    id: r.id,
    productId: r.productId,
    version: r.version,
    releasedAt: r.releasedAt,
    path: "",
  }));
}

const SCENARIOS: Record<ScenarioId, ScenarioConfig> = {
  log4shell: {
    kind: "demo",
    id: "log4shell",
    cve: "CVE-2021-44228",
    alertSummary:
      "Critical RCE in Apache Log4j (Log4Shell). CISA KEV lists CVE-2021-44228.",
    supplierAdvisory: loadSupplierNote(),
    releaseIds: portfolio.releases.map((r) => r.id),
    releases: demoReleases(),
    injectInc0007: true,
    vulnerablePackages: ["pkg:maven/org.apache.logging.log4j/log4j-core"],
    vulnerablePackage: "pkg:maven/org.apache.logging.log4j/log4j-core",
    components: {},
    fleet: fleet.releases as ScenarioConfig["fleet"],
  },
  "no-false-alarm": {
    kind: "demo",
    id: "no-false-alarm",
    cve: "CVE-2024-29041",
    alertSummary:
      "Express open redirect CVE-2024-29041. Not in CISA KEV; low EPSS.",
    supplierAdvisory: "No supplier advisory available.",
    releaseIds: portfolio.releases.map((r) => r.id),
    releases: demoReleases(),
    injectInc0007: false,
    vulnerablePackages: ["pkg:npm/express"],
    vulnerablePackage: "pkg:npm/express",
    components: {},
    fleet: fleet.releases as ScenarioConfig["fleet"],
  },
};

function isDemoId(id: string): id is ScenarioId {
  return DEMO_IDS.includes(id as ScenarioId);
}

/** Resolve scenario for a run (repo runs use `run.config`). */
export function getScenario(idOrRun: string | Pick<RunRow, "scenario" | "config">): ScenarioConfig {
  if (typeof idOrRun === "string") {
    const cfg = SCENARIOS[idOrRun as ScenarioId];
    if (!cfg) throw new Error(`Unknown scenario: ${idOrRun}`);
    return cfg;
  }
  if (idOrRun.config) return idOrRun.config;
  return getScenario(idOrRun.scenario);
}

/** purls from demo SBOM files or repo intake components on the scenario. */
export function sbomPurls(scenario: ScenarioConfig, releaseId: string): string[] {
  const fromConfig = scenario.components[releaseId];
  if (fromConfig?.length) return fromConfig.map((c) => c.purl);
  const [product, version] = releaseId.split("@");
  try {
    const bom = JSON.parse(
      readFileSync(
        join(process.cwd(), "data", "sbom", `${product}-${version}.cdx.json`),
        "utf8",
      ),
    ) as { components?: { purl?: string }[] };
    return (bom.components ?? []).flatMap((c) => (c.purl ? [c.purl] : []));
  } catch {
    return [];
  }
}

export function matchesVulnerablePackage(
  scenario: ScenarioConfig,
  purl: string,
): boolean {
  const prefixes = scenario.vulnerablePackages.length
    ? scenario.vulnerablePackages
    : scenario.vulnerablePackage
      ? [scenario.vulnerablePackage]
      : [];
  return prefixes.some((prefix) => purl.startsWith(`${prefix}@`));
}

export function fleetLines(
  scenario: ScenarioConfig,
  releaseIds: string[],
): string {
  const rows = scenario.fleet ?? [];
  if (rows.length === 0) return "";
  return rows
    .filter((r) => releaseIds.includes(r.releaseId))
    .map(
      (r) =>
        `${r.releaseId}: ${r.total} ${r.unitType} (SIMULATED fleet data) — ` +
        Object.entries(r.byCountry)
          .map(([country, units]) => `${country} ${units}`)
          .join(", "),
    )
    .join("\n");
}

export function portfolioSummary(scenario: ScenarioConfig): string {
  return scenario.releases
    .map((r) => {
      const name =
        scenario.kind === "demo"
          ? portfolio.products.find((p) => p.id === r.productId)?.name
          : r.productId;
      return `${r.id} (${name ?? r.productId})`;
    })
    .join("; ");
}

export function releaseDate(
  scenario: ScenarioConfig,
  releaseId: string,
): string | null {
  const rel = scenario.releases.find((r) => r.id === releaseId);
  if (!rel?.releasedAt) return null;
  return new Date(`${rel.releasedAt}T00:00:00.000Z`).toISOString();
}

export function productIdForRelease(releaseId: string): string {
  return releaseId.split("@")[0] ?? releaseId;
}

export function earlierReleasesOfProduct(
  scenario: ScenarioConfig,
  releaseId: string,
): string[] {
  const productId = productIdForRelease(releaseId);
  const rel = scenario.releases.find((r) => r.id === releaseId);
  if (!rel?.releasedAt) return [];
  return scenario.releases
    .filter(
      (r) =>
        r.productId === productId &&
        r.releasedAt &&
        rel.releasedAt &&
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

export function isDemoScenarioId(id: string): boolean {
  return isDemoId(id);
}