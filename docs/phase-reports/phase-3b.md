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

## Notes
- Tool agents still use Phase 3a ledger + `formatEvidenceLedger`; engine wires a per-step evidence sink into tools.
- Drizzle `allocateEvidenceId` stubs are placeholders; step allocates ids from snapshot + buffer (same as memory repo).