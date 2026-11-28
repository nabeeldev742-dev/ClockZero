# ClockZero — Architecture

This document matches the implemented codebase as of Phase 4b (see `docs/phase-reports/`). The normative spec remains `docs/BUILD_SPEC.md`.

## Layered design

```
Presentation (app/, components/)     →  API routes only (fetch)
API (app/api/)                     →  lib/engine/* entry points
Engine (lib/engine/)               →  agents, domain, tools, infra repos
Agents (lib/agents/)               →  lib/infra/llm + tool fns from engine
Domain (lib/domain/)               →  pure logic, imports lib/shared only
Tools (lib/tools/)                 →  HTTP, cache, evidence sink interface
Infrastructure (lib/infra/)        →  LiteLLM, Neon, ratelimit, spend helpers
Shared (lib/shared/)               →  Zod schemas, event types, UI view types
```

ESLint `no-restricted-imports` in `eslint.config.mjs` enforces:

- `app/**` and `components/**` must not import engine, infra, tools, or agents (except `app/api/**`).
- `lib/agents/**` must not import `lib/infra/db`.
- `lib/domain/**` must not import anything outside `lib/shared`.

## Run lifecycle

```mermaid
stateDiagram-v2
  [*] --> created: POST /api/runs
  created --> running: browser POST /step loop
  running --> running: more steps
  running --> paused_budget: spend cap
  running --> failed: step.failed
  running --> awaiting_approval: reporting + audits complete
  awaiting_approval --> completed: optional human approve / confirm
  paused_budget --> running: cap cleared
  failed --> running: user Retry (re-drive step loop)
```

**Live runs:** The investigation room (`components/runs/InvestigationRoom.tsx`) polls `GET /api/runs/:id/events?after=0` every 1.5s and loops `POST /api/runs/:id/step` until status is terminal (`runIsActive` in `lib/shared/investigation-view.ts`). Closing the tab pauses; refresh resumes with the same run id.

**Replay runs:** `GET /api/replays/:scenario` serves JSON recorded by `scripts/record-replay.ts`. `ReplayPlayer` advances events with original relative timing (1×/2×/4×). `lib/shared/replay-filter.ts` hides snapshot objects until their ids appear in played events.

**Locking:** `lib/engine/lock.ts` prevents concurrent steps on the same run (relevant for multiple tabs).

## Step algorithm (engine)

Implemented in `lib/engine/step.ts` (one agent action per HTTP request):

1. Load snapshot from `createDrizzleRunRepository()` (`lib/infra/db/repositories.ts`).
2. Take the next `PlanStep` from `runs.plan` (Coordinator-authored; re-plans on `replan.triggered`).
3. Dispatch by agent id: structured output and/or tool loop (`lib/agents/tool-loop.ts`, max steps cap).
4. Persist claims, evidence, reports, decisions; append hash-chained `ChainEvent`s.
5. Run domain guards (`lib/domain/guards.ts`) and deterministic engine passes:
   - VEX from `lib/engine/vex-engine.ts`
   - CRA decision table `lib/domain/decision.ts` → `decision.changed` events
   - Clocks `lib/domain/clock.ts` when reportable
   - Optional SIMULATED INC-0007 via `evidence.injected` (scenario `log4shell` only)
6. Record token usage and estimated USD on the run; check spend cap and rate limits.

Auditor rejections mark claims rejected and enqueue Coordinator triggers for re-plan steps.

## Event model

Canonical kinds: `lib/shared/events.ts` (`EventKind` enum). Examples:

| Kind | Meaning |
|---|---|
| `agent.started` | New timeline card |
| `tool.called` / `tool.result` | Tool loop trace |
| `claim.proposed` | New claim id |
| `audit.verdict` | accept / reject / needs_more_evidence |
| `replan.triggered` | Coordinator reason |
| `decision.changed` | CRA row result per release |
| `clock.started` | awareness timestamp |
| `report.drafted` / `report.approved` | Reporting workflow |
| `step.failed` | Recoverable or terminal failure |
| `run.paused_budget` | Spend cap hit |

UI timeline assembly: `lib/shared/investigation-view.ts` → `components/investigation/Timeline.tsx`.

## API surface (implemented)

| Method | Path | Handler |
|---|---|---|
| GET | `/api/health` | DB + `LIVE_MODE` flag, no LLM |
| POST | `/api/runs` | `lib/engine/api.ts` `apiCreateRun` |
| POST | `/api/runs/:id/step` | `apiRunStep` |
| GET | `/api/runs/:id/events` | `apiEvents` (+ matrix, reports, plan, …) |
| POST | `/api/runs/:id/approve` | report approval |
| POST | `/api/runs/:id/confirm` | awareness / fix-available confirm |
| GET | `/api/runs/:id/export` | CSAF or evidence-pack JSON |
| GET | `/api/replays/:scenario` | static replay file |

All run routes use `export const runtime = "nodejs"`.

## Persistence

- Schema: `lib/infra/db/schema.ts`, migration under `drizzle/`.
- Seed: `scripts/seed.ts` → demo portfolio, fleet, SBOMs (see phase 1 report counts).
- Evidence and claims are scoped by `run_id` (composite keys per BUILD_SPEC [R3]).

## Testing boundaries

| Layer | Location | LLM |
|---|---|---|
| Domain | `tests/domain/` | No |
| Tools | `tests/tools/` | No (HTTP fixtures, `--offline` probe) |
| Agents | `tests/agents/` | Recorded fixtures in `tests/fixtures/llm/` |
| Engine | `tests/engine/` | Queued fixtures |
| Shared UI/replay | `tests/shared/` | No |

`npm test` must stay at **zero** real model calls.

## Deploy tracing

`next.config.ts` limits serverless traces to data subsets and excludes `data/code/**` from bundles. Turbopack may still warn on dynamic FS in `lib/tools/code-path.ts` when API routes pull in the engine (documented in phase 4b report).