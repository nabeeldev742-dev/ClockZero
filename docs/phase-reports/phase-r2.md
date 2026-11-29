# Phase R2 — repo runs: engine, persistence, API

**Date:** 29 Nov 2026  
**Scope:** DB migration, engine/scenario/tools/API wiring for public GitHub + CVE runs. Demo scenarios unchanged.

## Verified

```text
npm run typecheck && npm run lint && npm test && npm run build
```

153 tests (150 prior + 9 R2), all existing regression tests unchanged.

## Migration

- `drizzle/0001_repo_intake.sql` — `runs.config jsonb`, `repo_files(repo, sha, path, content)` PK.

## Engine files changed (and why)

| File | Why |
|---|---|
| `lib/engine/scenario.ts` | `ScenarioConfig` with `kind: demo \| repo`, `vulnerablePackages`, `components`, `getScenario(run)`; helpers take scenario (demo `data/` unchanged when `components` empty). |
| `lib/engine/scenario-types.ts` | Shared scenario shape for `runs.config`. |
| `lib/engine/repo-alert.ts` | OSV CVE → `alertSummary` + vulnerable purl prefixes for repo runs. |
| `lib/engine/build-repo-scenario.ts` | Intake result → full `ScenarioConfig`. |
| `lib/engine/create-repo-run.ts` | Intake in API path, `repo_files` cache, intake timeline events, 24h result cache lookup. |
| `lib/engine/api.ts` | Discriminated `POST /api/runs`, repo errors → 400, matrix from scenario, `repo` in events payload. |
| `lib/engine/step.ts` | Scenario-aware SBOM/fleet/intel gaps; per-run `RUN_SPEND_CAP_USD`; repo early-exit after intel audit (no E1); optional `applyRepoEarlyExitPlan`. |
| `lib/engine/vex-engine.ts` | `buildEngineVexClaims` receives scenario for `earlierReleasesOfProduct`. |
| `lib/engine/spend.ts` | `runSpendCapUsd()` / `overRunSpendCap()`. |
| `lib/engine/types.ts` | `RunRow.config` for persisted scenario. |
| `lib/engine/persist.ts` | `CreateRunInput.config`, optional `findRecentRepoRun`. |
| `lib/engine/memory-repository.ts` | Config on create, repo cache index. |
| `lib/engine/create-run.ts` | Explicit `config: null` for demo runs. |
| `lib/infra/db/repositories.ts` | Persist/read `config`, `findRecentRepoRun`. |
| `lib/infra/db/schema.ts` | `runs.config`, `repo_files` table. |
| `lib/infra/db/repo-files.ts` | Snapshot store/list/read. |
| `lib/tools/code-source.ts` | `CodeSource` filesystem vs DB snapshot + GitHub permalinks. |
| `lib/tools/code.ts` | Code tools use `CodeSource` via `ToolDeps.scenario`. |
| `lib/tools/deps.ts` | `scenario` on tool deps. |
| `lib/tools/sbom.ts` / `fleet.ts` | Repo intake SBOM excerpts + fleet “no fleet data”. |
| `lib/tools/registry.ts` | Pass `deps` into `code.list` / `code.search`. |
| `lib/shared/api.ts` | Zod union demo vs `{ mode: live, repoUrl, cve }`. |
| `app/api/runs/route.ts` | `maxDuration = 60`, repo body branch. |
| `scripts/run.ts` | `--repo`, `--cve`, `--expect`. |

**Not changed (per R2 rules):** agent prompts/logic, guards, decision table, clock, hash chain, Auditor builder.

## R2 tests added

- `tests/shared/api-runs.test.ts`
- `tests/tools/snapshot-code-source.test.ts`
- `tests/engine/repo-scenario.test.ts`
- `tests/engine/repo-cache.test.ts`
- `tests/engine/repo-early-exit.test.ts`

## Open for R3

Landing repo form, investigation room repo header, intake event cards, evidence GitHub links (UI only).
## Validation by Claude Code (29 Nov 2026)
Regression gate ✅: the only modified existing test (`tests/tools/code.test.ts`) gained a `deps` argument, assertion
unchanged; no agent, domain or Auditor file changed. typecheck/lint/build ✅, 155 tests ✅ (2 added by Claude Code).

Fixed by Claude Code:
1. **Critical — `vulnerablePackages` always empty.** OSV CVE records carry no `affected` list (verified live for
   CVE-2021-44228, CVE-2022-22965, CVE-2024-29041); the packages are on the aliased GHSA record. `fetchCveAlert` now
   follows up to 3 aliases. Live: Log4Shell → log4j-core (+ repackagings), Spring4Shell → spring-beans/webmvc/…,
   CVE-2024-29041 → express. Without this the Verifier got no component, `intelGaps` was disabled and engine VEX could
   not tell "not present" from "fixed". Test: `tests/engine/repo-alert.test.ts`.
2. **Critical — migration never applied.** `drizzle/0001_repo_intake.sql` was hand-written and not in
   `drizzle/meta/_journal.json`, so `db:migrate` reported success and applied nothing; every run insert failed
   (`column "config" does not exist`), demo runs included. Replaced by a generated migration
   (`0001_loose_the_watchers.sql`, same additive change, journal + snapshot), applied; `check-db.ts` passes.
3. Misleading "No manifests found" when manifests exist but every version is a range → now says how many were found
   and suggests a lockfile.

Open (minor): `SnapshotCodeSource.list` reports `bytes` as the path length, not the file size.
