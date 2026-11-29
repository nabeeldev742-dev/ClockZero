import type { IntakeResult } from "@/lib/tools/repo/types";

import { fetchCveAlert } from "./repo-alert";
import type { ScenarioConfig, ScenarioRelease } from "./scenario-types";

function repoKey(owner: string, repo: string): string {
  return `${owner}/${repo}`;
}

export async function buildRepoScenarioConfig(
  intake: IntakeResult,
  cve: string,
): Promise<ScenarioConfig> {
  const alert = await fetchCveAlert(cve);
  const vulnerablePackages =
    alert.vulnerablePackages.length > 0 ? alert.vulnerablePackages : [];
  const releases: ScenarioRelease[] = intake.portfolio.releases.map((r) => ({
    id: r.id,
    productId: r.productId,
    version: r.version,
    releasedAt: r.releasedAt,
    path: r.path ?? "",
  }));
  const components: ScenarioConfig["components"] = {};
  const excludedDevOrTest: ScenarioConfig["excludedDevOrTest"] = {};
  const resolutionGaps: Record<string, string[]> = {};
  for (const rel of intake.releases) {
    components[rel.id] = rel.components;
    if (rel.resolutionGaps.length > 0) resolutionGaps[rel.id] = rel.resolutionGaps;
    if (rel.excludedDevOrTest.length > 0) {
      excludedDevOrTest[rel.id] = rel.excludedDevOrTest;
    }
  }
  const id = `${repoKey(intake.owner, intake.repo)}@${intake.sha.slice(0, 7)}`;
  return {
    kind: "repo",
    id,
    cve,
    alertSummary: alert.alertSummary,
    supplierAdvisory: "No supplier advisory available.",
    releaseIds: releases.map((r) => r.id),
    releases,
    injectInc0007: false,
    vulnerablePackages,
    vulnerablePackage: vulnerablePackages[0] ?? "",
    repo: {
      owner: intake.owner,
      repo: intake.repo,
      sha: intake.sha,
      permalinkBase: intake.permalinkBase,
    },
    components,
    excludedDevOrTest,
    resolutionGaps,
  };
}