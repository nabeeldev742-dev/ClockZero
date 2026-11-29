# Phase 3a — LLM layer, agents, contract tests

**Date:** 28 Nov 2026  
**Scope:** CURSOR_PLAN Phase 3 checklist items **1–11** and **21** only (no engine, API, or `scripts/run.ts`).

## Done

### LLM layer (items 1–3)
- `lib/infra/llm-structured.ts`: JSON-in-text, fence strip, Zod refine, one repair pass, `StructuredOutputError`, usage + USD via `PRICE_PER_MTOK`.
- Injectable `StructuredTransport`; `tests/fixtures/llm/transport.ts` + sample `coordinator/contract-valid.initial.json`.
- `lib/agents/tool-loop.ts`: `generateText` + tools, `stopWhen: isStepCount(n)`, test `ToolLoopTransport`.
- Helpers: `load-prompt.ts`, `structured-call.ts`, `ai-tools.ts`, `get-model.ts`, `inputs.ts`, `_shared-rules.md`, `schemas.ts`.

### Agents (items 4–11)
| Agent | Model | Tools | Files |
|-------|-------|-------|-------|
| coordinator | reason | none | `coordinator/agent.ts`, `prompt.md` |
| intel | fast | sbom, osv, kev, euvd, epss, fleet, incidents | `intel/*` — tool loop + structured claims |
| investigator | reason | code.* | `investigator/*` — 8-step loop + EXPOSURE; step-limit → `under_investigation` |
| verifier | fast | osv.* | `verifier/*` — V1 alert-CVE scope [R3] |
| reporting | reason | none | `reporting/*` — 3 vs 1 report rule |
| auditor | reason | none | `auditor/*` — §11.2 wording rule verbatim |

`lib/agents/index.ts` exports `AGENTS` map. Agents use `ctx.models` in live runs and transports in tests (no `lib/infra/llm` import — safe for Vitest).

### Contract tests (item 21)
- `tests/agents/*.contract.test.ts` — per agent: valid, invalid→repair, invalid×2 → `StructuredOutputError`.
- `tests/agents/llm-structured.contract.test.ts` — repair failure path.
- **102 tests** total; **zero** real LLM calls (`LITELLM_API_KEY` unset).

## Verified
```text
npm run typecheck && npm run lint && npm test
```

## Not in scope (Phase 3b)
- Engine (`lib/engine/*`), API step routes, `scripts/run.ts`, integration test item 22.

## Cost
- $0 (no live model calls in this phase).

## Validation by Claude Code (28 Nov 2026)
Read in full: `tool-loop.ts`, `ai-tools.ts`, `llm-structured.ts`, intel / investigator / verifier agents,
investigator / intel / auditor prompts, `inputs.ts`. Real agents confirmed: model-chosen tools via `generateText`
tool loop, every call traced as `tool.called` / `tool.result`, no forced `toolChoice`, `maxOutputTokens` set.
- Fixed (would burn budget): the final structured call only saw the loop's closing text, not the evidence ids the
  tools returned, so claims would cite non-existent ids → G1 rejections → re-plan loops. `runToolLoop` now returns
  an evidence `ledger` (from `step.toolResults`) and all three tool agents append it to the final prompt.
- Fixed (fabricated citation): investigator step-limit fallback cited a hard-coded `EV-0001`. Removed; the
  structured call already returns `under_investigation` on thin evidence.
- Added a 45 s `abortSignal` to tool loops (Vercel 60 s limit).
- Investigator prompt: generic investigation method (follow data across helper files; check build/config for
  mitigations; only `code.read` is citable). Fixed "CSAP" typo.
- Phase 3B notes added to CURSOR_PLAN 17b (shared sink, Auditor input contents, rejection reason on re-investigation).
- Re-verified: typecheck ✅ · lint ✅ · tests ✅ 102/102.
- Open: 46 files (Phases 0–1 + validation fixes) still uncommitted.

## Notes
- Intel / verifier / investigator: two-phase pattern (tool loop narrates, `callStructured` emits schema).
- OSV `matchesAlertCve` rule for `COMPONENT_PRESENT` is in intel prompt + structured user message (17b).