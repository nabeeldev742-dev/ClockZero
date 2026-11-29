import { z } from "zod";

export type RepoEcosystem = "maven" | "npm" | "pypi" | "go";

export type DirectDep = {
  ecosystem: RepoEcosystem;
  name: string;
  version: string | null;
  declared?: string;
  file: string;
  line: number;
};

export type ResolvedDep = {
  ecosystem: RepoEcosystem;
  name: string;
  version: string;
  relation: "direct" | "indirect";
  via: string[];
};

export type ExtractedFile = { path: string; content: string };

export type PortfolioRelease = {
  id: string;
  productId: string;
  version: string;
  path: string;
  releasedAt?: string;
};

export type PortfolioProduct = {
  id: string;
  name: string;
  type?: string;
};

export type IntakeComponent = {
  purl: string;
  ecosystem: RepoEcosystem;
  name: string;
  version: string;
  source: "lockfile" | "manifest" | "depsdev" | "github-sbom";
  file?: string;
  line?: number;
  via: string[];
};

export type IntakeRelease = {
  id: string;
  productId: string;
  version: string;
  path: string;
  components: IntakeComponent[];
  unresolved: DirectDep[];
  excludedDevOrTest: DirectDep[];
  /** Why this release's bill of materials may be incomplete (empty = complete). "Not present" is unproven otherwise. */
  resolutionGaps: string[];
};

export type IntakeResult = {
  owner: string;
  repo: string;
  sha: string;
  permalinkBase: string;
  files: ExtractedFile[];
  portfolio: {
    products: PortfolioProduct[];
    releases: PortfolioRelease[];
  };
  releases: IntakeRelease[];
  warnings: string[];
};

export const ClockzeroPortfolioSchema = z.object({
  org: z.object({ name: z.string() }).optional(),
  products: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.string().optional(),
    }),
  ),
  releases: z.array(
    z.object({
      id: z.string(),
      productId: z.string(),
      version: z.string(),
      path: z.string().optional(),
      releasedAt: z.string().optional(),
    }),
  ),
  fleet: z
    .array(
      z.object({
        releaseId: z.string(),
        unitType: z.string(),
        byCountry: z.record(z.string(), z.number()).optional(),
      }),
    )
    .optional(),
});

export type GithubRepoErrorCode =
  | "not_found"
  | "private"
  | "archived_ok"
  | "too_large"
  | "rate_limited"
  | "upstream"
  | "invalid_input";

export class GithubRepoError extends Error {
  constructor(
    public readonly code: GithubRepoErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "GithubRepoError";
  }
}