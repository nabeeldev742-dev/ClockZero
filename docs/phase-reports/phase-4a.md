# Phase 4a report (UI slice: items 1–5, 8–10)

Scope: landing, shared investigation components, run room, reports workspace, about page, UI states, accessibility. **Not in scope:** replay record/playback (items 6–7), production `LIVE_MODE` (item 11).

## Checklist

| # | Item | Status | Notes / evidence |
|---|---|---|---|
| 1 | Landing `/` per §15 | ✅ | `components/landing/LandingPage.tsx`, `app/page.tsx` — headline, sub-headline, fact strip (PwC 3%), replay A/B buttons **disabled** with “Phase 4b” hint, live CTA uses `/api/health` + `POST /api/runs` (judge flow unchanged) |
| 2 | Shared investigation components | ✅ | `components/investigation/*` — Timeline, AgentCard, PortfolioMatrix, ClocksPanel, EvidenceDrawer, InvestigationFooter, Badge |
| 3 | Props-only components (no engine imports) | ✅ | Components import `lib/shared/ui-types` and view helpers only |
| 4 | `/runs/[id]` driver | ✅ | `components/runs/InvestigationRoom.tsx` — poll `/events?after=0` every 1.5s, `POST /step` loop with busy retry, budget / step.failed UI + Retry |
| 5 | `/runs/[id]/reports` | ✅ | `ReportsWorkspace.tsx` — tabs, DRAFT watermark, hover highlights, approve form, downloads; Scenario B “Not required” on early/notification |
| 6 | `record-replay.ts` | ❌ | Deferred to Phase 4b (per session scope) |
| 7 | `/replay/[scenario]` | ❌ | Deferred to Phase 4b |
| 8 | `/about` | ✅ | `app/about/page.tsx` — problem, flow, evidence levels, audit, safety/budget, sources |
| 9 | UI states §15 | ✅ | Working pulse, rejection border, fallback/unavailable chips, SIMULATED badge, disabled replays, step failed + Retry |
| 10 | Accessibility | ✅ | `:focus-visible` in `app/globals.css`, reduced-motion for pulse, stacked layout via Tailwind breakpoints, non-colour-only labels on chips |
| 11 | Production LIVE_MODE | ❌ | Out of 4a scope |

## Verification

- typecheck: **pass** (`tsc --noEmit`)
- lint: **pass** (`eslint .`)
- tests: **106 passed**, 26 files (`npm test`)
- acceptance (C3 replays/live): **not run** — replays and record script not implemented in 4a

## API additions (allowed: `lib/engine/api.ts` + events route only)

- `GET /api/runs/:id/events` returns additive fields: `claims`, `evidence`, `verdicts`, `decisions`, `reports` (`latestReports` from `lib/engine/reports.ts`), `plan`, `cve`, `scenario`, `mode`, `matrix`, enriched `run.clocks` with computed deadlines.
- Existing `events` and `run` shapes unchanged for prior consumers.

## Deviations from the spec

- Replay buttons shown but disabled until `data/replays/*.json` and `/replay/[scenario]` exist (4b).
- Landing live run remains behind health gate; session did not start live runs (per instructions).
- Agent-flow on `/about` is structured HTML sections rather than rendered Mermaid/SVG (acceptable per plan for 4a; motion in Phase 5 optional).

## Files created or changed

- `lib/engine/api.ts`, `app/api/runs/[id]/events/route.ts`
- `lib/shared/ui-types.ts`, `lib/shared/investigation-view.ts`
- `components/investigation/*`, `components/landing/LandingPage.tsx`, `components/runs/*`
- `app/page.tsx`, `app/runs/[id]/page.tsx`, `app/runs/[id]/reports/page.tsx`, `app/about/page.tsx`
- `app/layout.tsx`, `app/globals.css` (metadata + a11y)

## Open issues / risks for the next phase

- Record replays from a passing `--assert` run (4b); wire replay route + enable landing buttons.
- End-to-end manual pass on a completed run id once engine validation finishes (timeline, matrix drawer, reports hover map).
- Vercel `LIVE_MODE` caps still outstanding (item 11).

## Validation by Claude Code (28 Nov 2026)
- Scope respected: of the protected paths, only `lib/engine/api.ts` changed (additive read-only fields). ✅
- No `dangerouslySetInnerHTML` / `innerHTML` / `eval`; components and pages import no engine/infra/tools/agents. ✅
- typecheck ✅ · lint ✅ · tests ✅ 107/107 · `npm run build` ✅ (all routes compile).
- Run driver (`InvestigationRoom`) loops `POST /step` with busy back-off and stops on terminal status; the
  engine lock makes several open tabs safe. ✅
- Open (fix in 4b): build warns "dynamic filesystem access causes tracing of the whole project" from
  `lib/tools/code-path.ts` (deploy size); the step-failed banner shows the first `step.failed` in history even
  after later success; the drive loop has no try/catch around `res.json()` (a 500 would end it silently).
- Not yet verified visually in a browser: do it on the first good recorded run in 4b.

## Cost

- Zero LLM calls in this phase.