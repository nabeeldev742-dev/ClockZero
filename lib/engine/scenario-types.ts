import type { IntakeComponent } from "@/lib/tools/repo/types";
import type { DirectDep } from "@/lib/tools/repo/types";

export type ScenarioId = "log4shell" | "no-false-alarm";

export type ScenarioRelease = {
  id: string;
  productId: string;
  version: string;
  releasedAt?: string;
  path?: string;
};

export type ScenarioFleetRelease = {
  releaseId: string;
  total: number;
  unitType: string;
  byCountry: Record<string, number>;
};

/** Full scenario config stored on demo definitions or `runs.config` for repo runs. */
export type ScenarioConfig = {
  kind: "demo" | "repo";
  id: string;
  cve: string;
  alertSummary: string;
  supplierAdvisory: string;
  releaseIds: string[];
  releases: ScenarioRelease[];
  injectInc0007: boolean;
  vulnerablePackages: string[];
  /** First vulnerable package prefix (demo compatibility). */
  vulnerablePackage: string;
  repo?: {
    owner: string;
    repo: string;
    sha: string;
    permalinkBase: string;
  };
  components: Record<string, IntakeComponent[]>;
  excludedDevOrTest?: Record<string, DirectDep[]>;
  /** Repo runs: per release, why the bill of materials may be incomplete (see IntakeRelease.resolutionGaps). */
  resolutionGaps?: Record<string, string[]>;
  fleet?: ScenarioFleetRelease[];
};