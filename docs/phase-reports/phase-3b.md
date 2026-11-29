# Phase 3b — Engine, API, run script, integration tests

**Date:** 28 Nov 2026  
**Scope:** CURSOR_PLAN Phase 3 checklist **12–20** and **22** (Phase 3a agents unchanged).

## Done

### Engine (12–18)
- `lib/engine/persist.ts` — `RunRepository` interface.
- `lib/engine/memory-repository.ts` — in-memory repo (tests, fixture runs).
- `lib/infra/db/repositories.ts` — Drizzle implementation (live/API/`run.ts`).
- `lib/engine/lock.ts`, per-run lock with `busy` response.
- `lib/engine/step.ts` — §12.2 step loop: budget, plan/triggers, agents, guards, auditor, deterministic VEX, decisions, clocks, spend; replay skips live INC-0007 injection.
- `lib/engine/scenario.ts`, `create-run.ts`, `vex-engine.ts`, `auditor-build.ts`, `assert-scenario.ts`, `csaf-export.ts`.
- `lib/engine/spend.ts` — cap vs gateway spend (gateway read in `lib/infra/llm.ts`).
- `lib/infra/ratelimit.ts` — per-day IP hash limits.

### API (19)
- `POST /api/runs`, `POST /api/runs/:id/step` (`maxDuration = 60`), `GET /api/runs/:id/events`, `POST approve`, `POST confirm`, `GET export`.
- Zod bodies in `lib/shared/api.ts`; errors `{ error: { code, message } }`.

### Scripts (20)
- `scripts/run.ts` — engine loop, timeline print, `--scenario`, `--assert`, `--record` (writes `tests/fixtures/llm/`). **Not executed live in this session.**

### Tests (22)
- `tests/engine/integration.test.ts` — Scenario A/B fixture queues, hash chain, lock busy, two runs / id isolation.
- **106 tests** green, **no** real LLM (`LITELLM_API_KEY` unset).

## Verified
```text
npm run typecheck && npm run lint && npm test
```

## Developer next
```text
npx tsx scripts/run.ts --scenario log4shell --assert --record
```

## Cost
- $0 in this session (no live LLM).

## Validation by Claude Code (28 Nov 2026)
Read in full: `step.ts`, `repositories.ts`, `vex-engine.ts`, `scenario.ts`, `api.ts`, `run.ts`, `assert-scenario.ts`.

Fixed before any live run:
- `run.ts` could not work: imported the `server-only` LLM module (crashes outside Next) and passed a fake
  "recording" transport that answered `{}` to every structured call (tool loops would spend, then every agent
  fails). Rewritten: real models via `llm-core`, gateway budget before/after, hard stop at $2 per run.
- Lock was read-then-write (two requests could both run a paid step). Now one atomic `UPDATE … WHERE lock
  free RETURNING`. Proven on Neon by `scripts/check-db.ts` (1 of 4 concurrent requests wins; chain verifies).
- Engine VEX: `packagePresent` was `hasE1` → gateway 3.2 became `component_not_present` instead of `fixed`.
  Now from the SBOM file. Fake `EV-0001` citation removed (engine records SBOM evidence itself).
- Supplier advisory loaded from a non-existent file → planted twist #2 missing. Now `supplier-note-nw-gateway.md`.
- INC-0007 lived in an in-memory map → lost between serverless requests. Rebuilt from `evidence.injected` events.
- `replanCounts` was never incremented → 3-re-plan cap never fired. Now counted per release / "cve" / "reports";
  past the cap no trigger is added (spend guard). Report-sentence rejections now trigger a re-plan.
- Coordinator saw only counts → would re-plan from scratch. Now sees claims, decisions, completed steps, and
  which releases still need the Investigator.
- Failed steps were marked done (silent skips). Now retried, max 2, then skipped with a visible event.
- Superseded EXPOSURE claims now updated in the same step; Auditor not called when nothing is pending;
  Intel uses the plan step's releases; Verifier purl from SBOM; `fixAvailableAt` from the fixing release date;
  Reporting gets real fleet numbers; `/key/info` URL unified (`fetchGatewaySpend` in `llm-core`).
- `assert-scenario.ts` strengthened: golden VEX per release, real rejection (not any verdict), Intel tool calls,
  Investigator ≥ 2 tool calls on gateway 3.1, ≥ 2 plans, severeIncidentFlag, report counts.

Live Scenario B runs (real cost: $0.137, then ~$0.03; total gateway spend $0.17 of $25):
- Run 1: Intel made no tool calls (Haiku), engine then wrote VEX with no OSV evidence (false all-clear risk),
  Investigator ran without E2, Intel JSON truncated at 1000 output tokens. Fixed: Intel fails the step when it
  made no tool calls; engine VEX waits for OSV evidence; Investigator only for E1+E2 releases (engine-enforced);
  `MAX_OUTPUT_TOKENS` 4000.
- Run 2: Coordinator left every `releaseIds` empty (its prompt said so) → Verifier crashed on `undefined`,
  retried 30× (no model calls, $0). Fixed: empty = all, filtered to valid targets, else skip; failed steps
  capped at 2 attempts; Coordinator prompt requires explicit ids.

Re-verified: typecheck ✅ · lint ✅ · tests ✅ 106/106 · DB lock + chain ✅.
Open: a clean live Scenario B pass and the first Scenario A run (developer to approve each run).

## Notes
- Tool agents still use Phase 3a ledger + `formatEvidenceLedger`; engine wires a per-step evidence sink into tools.
- Drizzle `allocateEvidenceId` stubs are placeholders; step allocates ids from snapshot + buffer (same as memory repo).