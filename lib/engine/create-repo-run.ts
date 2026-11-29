import { intakeRepo } from "@/lib/tools/repo/intake";
import { GithubRepoError } from "@/lib/tools/repo/github";
import type { ExtractedFile } from "@/lib/tools/repo/types";

import { buildRepoScenarioConfig } from "./build-repo-scenario";
import type { RunRepository } from "./persist";
import type { RunMode } from "./types";
import {
  countRepoFiles,
  repoFilesKey,
  upsertRepoFiles,
} from "@/lib/infra/db/repo-files";

export function mapGithubError(err: GithubRepoError): {
  code: string;
  message: string;
} {
  const map: Record<string, string> = {
    private: "Repository is private",
    too_large: "Repository or download is too large",
    rate_limited: "GitHub rate limit exceeded",
    not_found: "Repository not found",
    invalid_input: "Invalid repository URL",
    // Never echo err.message: a failed request's text can contain the Authorization header (token leak, 29 Nov).
    upstream: "GitHub upstream error",
    archived_ok: "Repository is archived",
  };
  return {
    code: err.code,
    message: map[err.code] ?? err.message,
  };
}

export async function createRepoInvestigationRun(
  repo: RunRepository,
  input: {
    orgId: string;
    repoUrl: string;
    cve: string;
    mode: RunMode;
    ref?: string;
    /** Developer runs (scripts/run.ts) always investigate fresh; the 24 h cache is for the public app. */
    skipCache?: boolean;
  },
): Promise<
  | { runId: string; cached: boolean }
  | { error: { code: string; message: string } }
> {
  let intake;
  try {
    intake = await intakeRepo({ url: input.repoUrl, ref: input.ref });
  } catch (err) {
    if (err instanceof GithubRepoError) {
      return { error: mapGithubError(err) };
    }
    throw err;
  }

  if (intake.releases.every((r) => r.components.length === 0)) {
    const unresolved = intake.releases.reduce(
      (n, r) => n + r.unresolved.length,
      0,
    );
    return {
      error: {
        code: "no_manifests",
        message:
          unresolved > 0
            ? `Found ${unresolved} dependencies but no exact versions (ranges without a lockfile). Add a lockfile and try again.`
            : "No supported dependency files found (Maven, Gradle, npm, PyPI, Go).",
      },
    };
  }

  const repoKey = repoFilesKey(intake.owner, intake.repo);
  const stored = await countRepoFiles(repoKey, intake.sha);
  if (stored === 0) {
    await upsertRepoFiles(
      repoKey,
      intake.sha,
      intake.files.map((f: ExtractedFile) => ({
        path: f.path,
        content: f.content,
      })),
    );
  }

  let scenario;
  try {
    scenario = await buildRepoScenarioConfig(intake, input.cve);
  } catch (err) {
    return {
      error: {
        code: "osv_unavailable",
        message: err instanceof Error ? err.message : "OSV lookup failed",
      },
    };
  }

  const cached = input.skipCache
    ? null
    : await repo.findRecentRepoRun?.({
        repoKey,
        sha: intake.sha,
        cve: input.cve,
        withinHours: 24,
      });
  if (cached) {
    return { runId: cached.id, cached: true };
  }

  const run = await repo.createRun({
    orgId: input.orgId,
    scenario: scenario.id,
    cve: input.cve,
    mode: input.mode,
    config: scenario,
  });

  const intakeEvents = [
    {
      seq: 1,
      at: new Date().toISOString(),
      agent: "engine" as const,
      kind: "run.created" as const,
      payload: {
        scenario: scenario.id,
        cve: input.cve,
        mode: input.mode,
        kind: "repo",
      },
    },
    {
      seq: 2,
      at: new Date().toISOString(),
      agent: "engine" as const,
      kind: "tool.called" as const,
      payload: {
        tool: "repo.fetch",
        owner: intake.owner,
        repo: intake.repo,
        sha: intake.sha,
        files: intake.files.length,
      },
    },
    {
      seq: 3,
      at: new Date().toISOString(),
      agent: "engine" as const,
      kind: "tool.result" as const,
      payload: {
        tool: "repo.fetch",
        ok: true,
        warnings: intake.warnings,
      },
    },
    {
      seq: 4,
      at: new Date().toISOString(),
      agent: "engine" as const,
      kind: "tool.called" as const,
      payload: { tool: "sbom.resolve", releases: intake.releases.length },
    },
    {
      seq: 5,
      at: new Date().toISOString(),
      agent: "engine" as const,
      kind: "tool.result" as const,
      payload: {
        tool: "sbom.resolve",
        ok: true,
        components: intake.releases.reduce(
          (n, r) => n + r.components.length,
          0,
        ),
      },
    },
  ];

  await repo.persistStep({
    runId: run.id,
    runPatch: { status: "created" },
    newEvidence: [],
    newClaims: [],
    claimPatches: [],
    newVerdicts: [],
    newDecisions: [],
    newReports: [],
    newEvents: intakeEvents,
  });

  return { runId: run.id, cached: false };
}
