# Phase 1 report

## Checklist
| # | Item | Status | Notes / evidence |
|---|---|---|---|
| 1 | `data/portfolio.json`, `data/fleet.json` | ✅ | Matches BUILD_SPEC §9.1 / §9.3 (`unitType`, `byCountry`) |
| 2 | Six CycloneDX 1.5 SBOMs (14 components) | ✅ | `data/sbom/*.cdx.json` |
| 3 | `data/code/...` per §9.4 | ✅ | All gateway, servicetool, portal files + `RELEASE_NOTES.md` |
| 4 | Advisory + incident | ✅ | `data/advisories/supplier-note-nw-gateway.md`, `data/incidents/INC-0007.json` |
| 5 | Fictional labels | ✅ | Org name, advisory header, incident `simulated`, portal package descriptions |
| 6 | `lib/shared/schemas.ts` + events + ids | ✅ | ClaimDraftBase/Draft [R3] refine; EvidenceKind; Decision |
| 7 | `lib/shared/events.ts` | ✅ | All §12.4 kinds incl. `release.escalated` |
| 8 | `lib/shared/ids.ts` | ✅ | EV-/CL- format, parse, UUID check |
| 9 | `lib/infra/db/schema.ts` [R3] | ✅ | Composite PKs, nullable `release_id`, `engine` agent, plan/triggers, `events.at` text, indexes |
| 10 | `db:generate` + `db:migrate` | ✅ | `drizzle/0000_curious_jocasta.sql` applied to Neon |
| 11 | `scripts/seed.ts` idempotent | ✅ | `products=3 releases=6 components=14 fleet=17`; second run same counts |
| 12 | `rulebooks/cra.ts` | ✅ | 8 rows, deadlines, report kinds |
| 13 | `decision.ts` | ✅ | `evaluate`, `releaseDecisionInput`, `escalate` |
| 14 | `vex.ts` deterministic [R3] | ✅ | All branches + §16.3 engine rows tested |
| 15 | `clock.ts` | ✅ | UTC 24h / 72h / 14d |
| 16 | `guards.ts` G1–G5 [R3] | ✅ | G3 `component_not_present` exemption |
| 17 | `hashchain.ts` | ✅ | GENESIS, verify, tamper, JSON round-trip on `at` |
| 18 | `csaf.ts` | ✅ | draft status, buckets, snapshot test Scenario A |
| 19 | Decision tests (20 + input cases) | ✅ | `tests/domain/decision.test.ts` |
| 20 | VEX tests | ✅ | `tests/domain/vex.test.ts` |
| 21 | Clock tests | ✅ | `tests/domain/clock.test.ts` |
| 22 | Guards tests | ✅ | `tests/domain/guards.test.ts` |
| 23 | Hash chain tests | ✅ | `tests/domain/hashchain.test.ts` |
| 24 | CSAF tests | ✅ | `tests/domain/csaf.test.ts` (+ snapshot) |
| 25 | Seed / data counts | ✅ | `tests/domain/seed-data.test.ts` |

## Verification
- typecheck: **pass**
- lint: **pass** (added `data/code/**` to ESLint ignores — demo JS is never executed; satisfies no lint noise without running it)
- tests: **63 passed**, 11 files (`npm test`)
- seed: `npm run db:seed` ×2 → `products=3 releases=6 components=14 fleet=17` both times
- migration: `npm run db:generate` + `npm run db:migrate` success

## Deviations from the spec
- **`drizzle.config.ts`:** loads `.env.local` via `dotenv` so `db:migrate` finds `DATABASE_URL` (does not print secrets).
- **Fleet in DB:** 17 rows = one per country line in `fleet.json` (6 release aggregates); seed counts match expanded rows.
- **ESLint:** `data/code/**` ignored so fictional `server.js` is not linted (CLAUDE.md: never execute that tree).

## Files created or changed
- Data: `data/portfolio.json`, `data/fleet.json`, `data/sbom/*`, `data/code/**`, `data/advisories/*`, `data/incidents/*`
- Shared: `lib/shared/schemas.ts`, `events.ts`, `ids.ts`
- Domain: `lib/domain/**` (decision, vex, clock, guards, hashchain, csaf, rulebooks/cra.ts)
- DB: `lib/infra/db/schema.ts`, `drizzle/0000_curious_jocasta.sql`, `drizzle/meta/*`
- Scripts: `scripts/seed.ts`
- Tests: `tests/domain/*`, `tests/shared/schemas.test.ts`, `tests/domain/__snapshots__/csaf.test.ts.snap`
- Config: `drizzle.config.ts`, `eslint.config.mjs` (ignore `data/code`)

## Open issues / risks for the next phase
- Phase 2 tools should read SBOMs from `data/sbom` and use same purl set as seed.
- EUVD / Vercel still open from Phase 0 PROGRESS.
- CSAF snapshot will need review if export shape is tuned in Phase 3.

## Validation by Claude Code (28 Nov 2026)
Read in full: `decision.ts`, `rulebooks/cra.ts`, `vex.ts`, `guards.ts`, `hashchain.ts`, `db/schema.ts`,
`shared/schemas.ts`; spot-checked demo code, SBOMs, portal server. All match BUILD_SPEC rev 3.
- Fixed: guards named the release (or CVE) as the violation target; one release has several claims, so the engine
  could reject the wrong one. Now `guardClaims` accepts claims with `id` and uses it.
- Phase 3 notes added to CURSOR_PLAN item 17b (sentence → accepted-claim check, supersede old EXPOSURE claims,
  Postgres timestamp format, E4 fallback row).
- Re-verified: typecheck ✅ · lint ✅ · tests ✅ 63/63 · check-secrets ✅.
- Open: **nothing is committed yet** (repo has no commits).

## Cost (if any LLM calls were made)
- None (Phase 1 — zero LLM calls).