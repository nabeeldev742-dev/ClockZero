# ClockZero — Architecture

Aligned with the repo after Phase 4b (`docs/phase-reports/`). Normative spec: `docs/BUILD_SPEC.md`.

## Layers

```
app/, components/  →  fetch app/api only
app/api/           →  lib/engine/api.ts
lib/engine/        →  agents, domain, tools, infra/db repositories
lib/agents/        →  llm + tools (no direct DB)
lib/domain/        →  pure; lib/shared only
lib/tools/         →  HTTP, cache, evidence sink
lib/infra/         →  LiteLLM, Neon, ratelimit, spend
```

Enforced in `eslint.config.mjs` (`no-restricted-imports`).

## Live vs replay

| Mode | Driver | Data |
|---|---|---|
| Live | Browser loops `POST /api/runs/:id/step` (`InvestigationRoom.tsx`) | Neon snapshot via `GET .../events` |
| Replay | `ReplayPlayer` times events from file | `GET /api/replays/:scenario` → `data/replays/*.json` |

Replay recording: `scripts/record-replay.ts` (read-only DB). Refuses `status` other than `awaiting_approval` / `completed` or a broken hash chain unless `--out` is set for test exports.

## Step algorithm (`lib/engine/step.ts`)

One plan step per HTTP request (`MAX_STEPS` = 40).

1. Load snapshot; acquire per-run lock.
2. Run next pending `PlanStep` from `runs.plan` (Coordinator plans; engine may append steps — see below).
3. **Empty `releaseIds`** on a step → all valid targets for that agent (engine filters, e.g. investigator `todo`).
4. **Investigator:** only releases in `releasesNeedingInvestigator()` (E1 + global E2; not settled by engine VEX / existing exposure claims).
5. Agents: tool loop (Intel, Investigator, Verifier) then **`callStructured`** JSON-in-text + Zod (`lib/infra/llm-structured.ts`, one repair). Auto tool choice only — never forced `tool_choice`.
6. **Tool agents** pass `formatEvidenceLedger()` into the final prompt: every evidence id returned by tools, with tool name, args, and excerpt (`lib/agents/tool-loop.ts`). They may cite only those ids.
7. **Auditor:** scope from run state (`step.ts` ~669): proposed claims first; else unaudited sentences on latest drafts per kind (`latestReports`). Report audits include cited accepted claims, cited evidence excerpts, and **engine facts** (decisions, CRA clock JSON, SIMULATED fleet lines) from code (`auditor-build.ts`).
8. Engine passes: VEX claims, `decision.changed`, clocks (`lib/domain/clock.ts`), optional INC-0007 on `log4shell` live.
9. **Failures:** step retried up to **`MAX_STEP_FAILURES` (2)** then skipped with a visible event; **`MAX_REPLANS` (3)** per release then `NEEDS_HUMAN_DECISION` / escalation.
10. **Plan safety net:** if the plan ends without reports, or latest drafts lack audit, engine appends reporting + auditor steps and emits `plan.created` with agent `engine`.
11. Spend: per-call token caps; live cap uses gateway `/key/info` when `LIVE_MODE=on`.

## CRA clocks

`lib/domain/clock.ts`: 24 h early warning and 72 h notification from awareness; **final report due 14 days after `max(fixAvailableAt, awarenessAt)`** (ISO timestamps).

## Events

Kinds in `lib/shared/events.ts`. UI cards: `lib/shared/investigation-view.ts`.

## API routes

| Path | Role |
|---|---|
| `POST /api/runs` | create run |
| `POST /api/runs/:id/step` | one engine step |
| `GET /api/runs/:id/events` | timeline + snapshot fields |
| `POST approve` / `confirm` | human actions |
| `GET export` | CSAF or evidence pack |
| `GET /api/replays/:scenario` | replay JSON |
| `GET /api/health` | liveness, no LLM |

## Tests

Vitest under `tests/`; LLM responses from `tests/fixtures/llm/`. **`npm test` = 0 real LLM calls.** Final file/count on `main`: **TBD**.

## Deploy

`next.config.ts` narrows serverless file traces; excludes `data/code/**`. Turbopack may still warn on `lib/tools/code-path.ts` (static analysis of dynamic FS).