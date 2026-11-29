# Phase 2 report

## Checklist
| # | Item | Status | Notes / evidence |
|---|---|---|---|
| 1 | `lib/tools/types.ts` | ✅ | ToolResult, EvidenceDraft [R3], EvidenceSink, error codes incl. `unavailable` |
| 2 | `lib/infra/http.ts` | ✅ | 8s timeout, 1 retry, Zod validate (committed in group 1) |
| 3 | `lib/infra/cache.ts` | ✅ | DB + `MemoryIntelCache`, 6h TTL |
| 4 | Snapshots | ✅ | `data/snapshots/*` from `npx tsx scripts/fetch-snapshots.ts`; `_trimmed` KEV; no EUVD snapshot |
| 5 | Tool modules §10.2 | ✅ | `sbom`, `fleet`, `osv`, `kev`, `euvd`, `epss`, `code`, `incidents` |
| 6 | `code` path safety | ✅ | `lib/tools/code-path.ts`; tests for `../`, absolute, 80-line cap |
| 7 | `registry.ts` | ✅ | `toolsFor` / `buildToolRegistry` per §11.2 |
| 8 | `tests/tools/` | ✅ | 81 total tests (18 files); no network in tool tests |
| 9 | `scripts/probe.ts` | ✅ | `--offline` flag; logs C1 per release |
| 10 | EUVD Vercel debug route | ⚠️ | **Not added** — dev network already 403; EUVD returns `unavailable`. Developer can add temporary route on deploy per plan if desired |

## Verification
- typecheck: **pass**
- lint: **pass**
- tests: **81 passed** (18 files)
- `npx tsx scripts/probe.ts log4shell` (live): gateway@3.1 + servicetool@1.4 match CVE-2021-44228; 3.2/1.5/portal no; KEV true
- `npx tsx scripts/probe.ts no-false-alarm` (live): portal@2.0 match CVE-2024-29041; KEV false
- `npx tsx scripts/probe.ts --offline`: same match pattern as live (via `osv-purl-map.json` + vuln snapshots)
- LLM calls: **0**

## Deviations from the spec
- **`osv-purl-map.json`:** Per-purl offline map so `--offline` probe matches live (batch files alone mis-aligned indices).
- **SBOM/fleet offline:** `--offline` reads `data/sbom` and `fleet.json` instead of DB (probe offline without Neon).
- **`createToolDeps`:** Skips `getDb()` when `DATABASE_URL` unset so unit tests need no Postgres.
- **EUVD:** Still `unavailable` from dev + live probe (403); E2 via KEV per [R3].

## Files created or changed
- `lib/infra/http.ts`, `lib/infra/cache.ts` (group 1 with types)
- `lib/tools/*` (all tools, registry, code-path, snapshots helper)
- `data/snapshots/*`, `scripts/fetch-snapshots.ts`
- `scripts/probe.ts`
- `tests/tools/*`, `tests/fixtures/http/kev-trimmed.json`
- `eslint.config.mjs` unchanged in Phase 2

## Open issues / risks for the next phase
- EUVD from Vercel still unverified — grey chip wording in UI.
- Engine must wire `ToolDeps.sink` to real EV- id allocation and `incidentsByRun`.
- Intel agent will call these tools in a loop (Phase 3); no `toolChoice: required`.

## Validation by Claude Code (28 Nov 2026)
Read in full: `code-path.ts`, `code.ts`, `http.ts`, `registry.ts`, `osv.ts`, `kev.ts`, `euvd.ts`.
- Fixed (security): release-id regex accepted version `..`, so `nw-gateway@..` resolved to `data/code` and could
  list other products' code. Now `^[a-z0-9-]+@\d+(\.\d+)*$`.
- Fixed (correctness): Intel had `osv.query` (advisory ids only) but not `osv.vuln`, so it could not know which
  GHSA id is the alert CVE and would have guessed. `osv.query` now resolves aliases itself and returns
  `matchesAlertCve` / `alertAdvisoryIds` / `otherVulnIds` per purl (shared `loadVuln` helper; cached). New test.
- Fixed (no invented data): `euvd.lookup` defaulted to `exploited: false` on an unrecognised response shape;
  now returns `unavailable` unless the flag is explicit.
- Re-verified: typecheck ✅ · lint ✅ · tests ✅ 82/82 · offline probe = C1 · check-secrets ✅.
- Open: EUVD Vercel route skipped (acceptable, EUVD is best-effort). Phase 0/1 files still uncommitted.

## Cost (if any LLM calls were made)
- None.