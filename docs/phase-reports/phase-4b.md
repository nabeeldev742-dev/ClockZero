# Phase 4b report (replays + 4a validation fixes)

Scope: `scripts/record-replay.ts`, `/replay/[scenario]` player, landing replay buttons, and open items from §4a “Validation by Claude Code”.

## Checklist (Phase 4 items 6–7)

| # | Item | Status | Notes / evidence |
|---|---|---|---|
| 6 | `scripts/record-replay.ts` | ✅ | `scripts/record-replay.ts`; `npm run record-replay`; tested `npx tsx scripts/record-replay.ts ffb6416d-… --out data/replays/log4shell.test.json` → 121 events (file removed; not committed) |
| 7 | `/replay/[scenario]` | ✅ | `ReplayPlayer.tsx`, `app/replay/[scenario]/page.tsx`, progressive filter via `lib/shared/replay-filter.ts`, 1×/2×/4×, local confirm/approve messaging |

## 4a validation fixes

| Issue | Status | Notes |
|---|---|---|
| `step.failed` banner after recovery | ✅ | `InvestigationRoom.tsx` shows banner only when `run.status === "failed"` |
| Drive loop silent 500 on `res.json()` | ✅ | try/catch around JSON parse in poll and step loops |
| Build traces entire repo via `code-path.ts` | ⚠️ | `next.config.ts` narrows `outputFileTracingIncludes` and excludes `data/code/**`; Turbopack still warns on `lib/tools/code-path.ts` (cannot change `lib/tools` per parallel validation rule) |
| Landing replay buttons | ✅ | Enabled when `/api/replays/<scenario>` exists; “Recording coming soon” when 404 |
| Investigation components reused | ✅ | `InvestigationView.tsx` shared by live room and replay |

## Verification

- typecheck: **pass**
- lint: **pass**
- tests: **109 passed**, 27 files
- build: **pass** (2 Turbopack warnings on `code-path.ts`, same root cause as above)
- record-replay: executed on latest DB run id (status `failed`, warning printed); JSON wrote successfully
- LLM calls: **0**

## Deviations

- Official `data/replays/log4shell.json` and `no-false-alarm.json` are **not** committed yet — record from a passing `--assert` run before judging (script is ready).
- Replay reports respect optional `?through=` seq for partial spoiler control; defaults to full recording when opened from finished replay.

## Files created or changed

- `lib/shared/replay-types.ts`, `lib/shared/replay-filter.ts`, `tests/shared/replay-filter.test.ts`
- `scripts/record-replay.ts`, `data/replays/.gitkeep`
- `app/api/replays/[scenario]/route.ts`
- `app/replay/[scenario]/page.tsx`, `app/replay/[scenario]/reports/page.tsx`
- `components/runs/ReplayPlayer.tsx`, `ReplayClient.tsx`, `InvestigationView.tsx`
- `components/runs/InvestigationRoom.tsx`, `ReportsWorkspace.tsx`, `components/landing/LandingPage.tsx`
- `components/investigation/ClocksPanel.tsx`
- `next.config.ts`, `package.json`

## Open issues for Phase 4 (remainder)

- Record and commit Scenario A (≥1 rejection) and B replay JSON from validated live runs.
- Item 11: production `LIVE_MODE` and caps on Vercel.
- Optional: eliminate Turbopack `code-path` warning (needs a safe change in `lib/tools/code-path.ts` after engine freeze).

## Cost

- Zero LLM calls.