# ClockZero — Progress

## Phase R2 — repo engine + API (29 Nov 2026)

- `runs.config` + `repo_files`; repo `POST /api/runs` with intake, cache, early exit, per-run cap, code/sbom tools for snapshots.
- Demo scenarios regression gate: **153 tests** green (unchanged demo integration tests).
- Report: `docs/phase-reports/phase-r2.md`.

## Phase R1 — repo intake modules (29 Nov 2026)

- Added `lib/tools/repo/` (github, tar, filter, manifests, depsdev, purl, portfolio, intake) — public GitHub URL → extracted sources, direct deps, deps.dev transitive components, default portfolio.
- Offline tests in `tests/tools/repo/` using `tests/fixtures/repo/` (log4shell tarball, repo meta, deps.dev JSON). Injectable `fetch`; no network in tests.
- Optional commented `GITHUB_TOKEN=` in `.env.example`.
- **Verified:** `npm run typecheck && npm run lint && npm test && npm run build` — **133 tests** green.
- Report: `docs/phase-reports/phase-r1.md`.

## Phase 1 implementation (28 Nov 2026)

- Demo data on disk (portfolio, fleet, 6 SBOMs / 14 components, fictional code, advisory, incident).
- Full Drizzle schema + migration `drizzle/0000_curious_jocasta.sql` on Neon; idempotent `scripts/seed.ts` → `products=3 releases=6 components=14 fleet=17` (17 = per-country fleet rows).
- Pure domain: CRA decision table (20 exhaustive cases), deterministic VEX, UTC clock, guards G1–G5, hash chain, CSAF VEX builder; `lib/shared` schemas/events/ids.
- **Verified:** `npm run typecheck && npm run lint && npm test` — **63 tests** green; seed run twice — counts unchanged.
- Report: `docs/phase-reports/phase-1.md`.

## Phase 3B live runs (28 Nov 2026)

| Run | Real cost | Result |
|---|---|---|
| B #1 | $0.137 | Intel no tool calls; engine VEX without OSV evidence; Investigator without E2; Intel JSON truncated → fixed |
| B #2 | ~$0.03 | Coordinator left `releaseIds` empty → Verifier crash loop ($0, no model calls) → fixed |
| B #3 | $0.025 | Correct VEX/decisions; plan had no reporting → safety net + explicit pipeline in prompt |
| B #4 | $0.133 | Auditor lacked release labels / KEV citation; re-draft unaudited → fixed |
| B #5 | $0.122 | **ASSERT PASS**; found sentence-id collision across drafts → fixed |
| A #1 | $0.520 | 5/6 releases correct, INC-0007 + clock + rejection/re-plan all worked. ServiceTool 1.4 "affected" |

**Spec deviation (data): `data/code/nw-servicetool/1.4/build.gradle`.** In run A #1 the Investigator correctly
pointed out that the spec's `stripJndiLookup` task edits `build/libs/log4j-core-2.14.1.jar`, a file nothing in the
build creates, so it is not a working mitigation. The file now strips `JndiLookup.class` from the fat jar that
`shadowJar` builds and the installer ships. The intended twist (accepted inline mitigation) is unchanged; only its
technical correctness is fixed. Other fixes from A #1: report ids were not persisted (event ↔ row mismatch);
Auditor now sees engine facts (decisions, clock, fleet); Verifier told what other releases already ship.

**Spec deviation (schemas, §11.3):** free-text length limits raised (claim statement 400→1000, audit reason
300→1000, plan task/reason 200→500, Coordinator rationale 500→1000, release summary 300→600, change summary
400→1000). In run A #4 a thorough 300+ char Auditor reason failed schema validation and stopped the run; a hard
limit on an explanation should never fail an investigation. Prompts still ask for brevity.

| A #2 | $0.469 | 5/6; ServiceTool "undetermined": final call saw ids, not file contents → ledger now carries excerpts; final-report date before early warning → clock counts from max(awareness, fix) |
| A #3 | $0.025 | Intel JSON invalid twice → tolerant JSON extraction + error snippet |
| A #4 | $0.204 | ServiceTool now correct (inline mitigation found). Auditor reason > 300 chars failed the step → limits raised |

## Engine validation complete (29 Nov 2026)

Final confirmation round on frozen code — **both scenarios ASSERT PASS**:

| Run | Result | Cost | Notes |
|---|---|---|---|
| Scenario B | ✅ PASS | $0.085 | Intel omitted a finding; the new consistency check (`intelGaps`) caught it, the step retried and recovered |
| Log4Shell | ✅ PASS | $0.734 | 4 Auditor objections → re-plans → all 6 releases correct, severe flag set, chain verified |

Official replays recorded from these runs: `data/replays/log4shell.json` (226 events, 4 rejections, 3 reports),
`data/replays/no-false-alarm.json` (119 events, 1 report). Total gateway spend at this point: **$4.64 of $25**.

Later fixes from the A/B rounds: incident severity flag dropped when the decision name did not change; Reporting
got claims without release/type/VEX; Intel empty answers passed silently (now `intelGaps` consistency check, 4
tests); an unclaimed incident after a multi-trigger re-plan (engine now adds intel + audit steps); format failures
retried instead of failing the run; fail-fast only when retries are exhausted.

## Phase 0 implementation (28 Nov 2026)

- Next.js 15 App Router scaffold, layer ESLint config, LLM split (`llm.ts` / `llm-core.ts`), Neon Drizzle client stub, `/api/health`, `scripts/smoke.ts`, `check-secrets.sh`, Vitest scaffold, security headers + Vercel file tracing in `next.config.ts`.
- Gateway smoke + checks validated (see Still open below and `docs/phase-reports/phase-0.md`).

## Phase 0 research (28 Nov 2026)

Checked from the dev machine against live public endpoints.

| Check | Result |
|---|---|
| CVE-2021-44228 in CISA KEV | Yes (feed ~1.9 MB) |
| CVE-2024-29041 in CISA KEV | **No**, so Scenario B is valid |
| OSV `log4j-core@2.14.1` | 8 advisories incl. `GHSA-jfh8-c2jp-5v3q` → alias CVE-2021-44228 |
| OSV `log4j-core@2.17.1` | 4 advisories (2026 CVEs, e.g. CVE-2026-34479 / 34480), **not** CVE-2021-44228 |
| OSV `express@4.17.1` | `GHSA-rv95-896h-c2vc` → CVE-2024-29041, plus `GHSA-qw6h-vgh9-j6wx` |
| OSV `express@4.21.2` | No advisories |
| OSV querybatch | Returns ids only; aliases need `GET /v1/vulns/{id}` |
| EPSS API | Works. CVE-2021-44228 = 0.99999; CVE-2024-29041 = 0.0092 (2026-11-27) |
| ENISA EUVD API | **HTTP 403** (Azure WAF) on every endpoint and on the apidoc page, even with a browser User-Agent. Endpoints per third-party client specs: `/api/enisaid?id=`, `/api/vulnerabilities`, `/api/exploitedvulnerabilities` (latest only) |
| EC CRA reporting page, cra-guide penalties page | HTTP 200 |
| PwC press release | 403 to scripts; figure confirmed by web search: 3% of 100 German industrial firms self-assess as fully CRA-compliant (spring 2026) |

## Spec revision 3: changes made to `BUILD_SPEC.md` (marked [R3])

1. `KNOWN_EXPLOITED` is a CVE-level claim (no `releaseId`). Before this change, the Auditor rule would have rejected every KEV claim, so nothing could ever be reportable.
2. G3 exempts `component_not_present`, which needs SBOM evidence instead of code evidence.
3. The engine writes deterministic VEX values as accepted `EXPOSURE` claims (`agent: "engine"`), so reports and the CSAF export include them.
4. Releases with E1 but no E2 skip the Investigator, keeping Scenario B under 30 s. Added a Scenario B golden table.
5. Evidence and claim primary key is now `(run_id, id)`. Added `runs.plan`, `runs.triggers`, `claims.cve`, `runs.fix_available_at`.
6. `events.at` is stored as ISO text so the hash chain survives the DB round-trip.
7. `fixAvailableAt` is suggested by the engine and confirmed by a human (new `POST /confirm`).
8. EUVD is best-effort with no invented snapshot; E2 comes from KEV alone. Test once from Vercel.
9. Verifier V1 checks only the alert CVE; other advisories are informational (log4j 2.17.1 has 2026 CVEs).
10. Browser drives live runs; semaphore dropped; replay hides objects not yet reached; `release.escalated` event.

## Phase 3a implementation (28 Nov 2026)

- LLM structured helper (`callStructured`), tool loop, fixture transports, agent types/schemas.
- Six agents with `prompt.md` + `agent.ts` (coordinator, intel, investigator, verifier, reporting, auditor).
- Agent contract tests + hand-written LLM fixtures — **102 tests** green, no real LLM.
- Report: `docs/phase-reports/phase-3a.md`.
- **Next:** Phase 4 — core UI, replays, live safety.

## Phase 3b implementation (28 Nov 2026)

- Engine: repository (memory + Drizzle), lock, step algorithm, scenarios, spend cap, ratelimit.
- API routes for runs/step/events/approve/confirm/export.
- `scripts/run.ts` with `--assert` and `--record` (live run left to developer).
- Engine integration tests on hand-written LLM queues — **106 tests** green, no real LLM.
- Report: `docs/phase-reports/phase-3b.md`.

## Phase 4a implementation (28 Nov 2026)

- Extended `GET /api/runs/:id/events` (additive snapshot fields via `apiEvents()` + `latestReports`).
- UI types and view builders in `lib/shared/ui-types.ts`, `lib/shared/investigation-view.ts`.
- Pages: landing `/`, investigation room `/runs/[id]`, reports `/runs/[id]/reports`, `/about`.
- Shared presentation components under `components/investigation/` (no engine imports).
- Replay buttons disabled until Phase 4b; no `record-replay` or `/replay` yet.
- **Verified:** `npm run typecheck && npm run lint && npm test` — **106 tests** green; no LLM calls.
- Report: `docs/phase-reports/phase-4a.md`.
- **Next:** Phase 4b — record replays, replay player, enable landing replay buttons.

## Phase 4b implementation (28 Nov 2026)

- `scripts/record-replay.ts` + `lib/shared/replay-filter.ts` (progressive reveal during playback).
- `GET /api/replays/:scenario` serves `data/replays/<scenario>.json`.
- `/replay/[scenario]` player (1×/2×/4×) shares `InvestigationView` with live room; confirm/approve local-only in replay.
- Landing enables replay links when a recording file exists; otherwise “Recording coming soon”.
- Live room fixes: step-failed banner only on failed runs; JSON parse guarded in step loop.
- **Verified:** typecheck, lint, **109 tests**, `npm run build` (Turbopack still warns on `lib/tools/code-path.ts` — tools frozen).
- `record-replay` smoke: wrote 121-event JSON from latest DB run (not committed as official replay).
- Report: `docs/phase-reports/phase-4b.md`.
- **Next:** commit `log4shell.json` + `no-false-alarm.json` from assert-passing runs; Vercel `LIVE_MODE`.

## Phase 5a implementation (28 Nov 2026)

- Approved dependency **gsap** for motion; dark “incident command” theme (glass panels, semantic badge tones).
- GSAP: timeline stagger + rejection fly-back + re-plan pulse; matrix VEX/decision tick; clock panel ignition + countdown roll; evidence drawer slide; spend + fleet count-up.
- `prefers-reduced-motion` via `useSyncExternalStore` + CSS; no engine/agent/tool changes.
- **Verified:** typecheck, lint, **113 tests**, `npm run build`.
- Report: `docs/phase-reports/phase-5a.md`.
- **Next:** Optional Phase 5b Three.js (lazy, toggle); judging rehearsal on `/replay/log4shell`.

## Phase 5b implementation (28 Nov 2026)

- UI rebuilt to match `docs/design/mockup/` (tokens, `AgentOrb`, landing, investigation room, reports).
- Shared derivations: phase rail, agent states, key moments, portfolio tiles, report sentence groups (`lib/shared/room-view.ts`).
- **Verified:** typecheck, lint, **117 tests**, `npm run build`.
- Report: `docs/phase-reports/phase-5b.md`.
- **Next:** Optional Three.js toggle; final manual pass on Vercel.

## Phase 2 implementation (28 Nov 2026)

- Intel tools: OSV (query + vuln), KEV map cache, EPSS, EUVD best-effort, SBOM/fleet from DB, code list/search/read, incidents hook.
- HTTP client (8s, retry, Zod), intel_cache TTL 6h, snapshot fallbacks in `data/snapshots/` (+ `osv-purl-map.json`).
- `scripts/probe.ts` satisfies C1 live and `--offline`; **81 tests** green (no LLM).
- EUVD: `unavailable` (403) from dev on live probe — no snapshot shipped [R3].
- Report: `docs/phase-reports/phase-2.md`.

## Still open (Phase 0)
- [x] `npm install` (cache on D:); typecheck, lint, test green — validated 28 Nov
- [x] ESLint layer-rule proof
- [x] `bash scripts/check-secrets.sh` exits 0 (rewritten; self-tested)
- [ ] Delete the stray `Untitled` file (held the real key; now git-ignored)
- [x] Gateway model names: `claude-sonnet-5-5`, `claude-haiku` (confirmed via `/models`)
- [x] Structured output: Haiku native `Output.object` PASS; Sonnet native FAIL (Bedrock rejects forced
      `tool_choice`); **JSON-in-text + Zod PASS on Sonnet → used for both models** (needs `supportsStructuredOutputs: true` for native)
- [x] Tool calling (auto tool choice) PASS on Sonnet. Never force `toolChoice`.
- Smoke total spend: $0.0065 (gateway `/key/info`)
- [ ] Vercel deploy; `https://<vercel-url>/api/health` → `{"ok":true,"db":true,...}`
- [ ] EUVD reachability from Vercel (optional debug route on deploy; dev/probe: 403 unavailable)
- [ ] Open the PwC link once in a browser