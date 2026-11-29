# Phase 5c + Session R3 — UI mockup parity and repo investigation

**Scope:** `app/`, `components/`, `app/globals.css`, `lib/shared/*` view helpers only. No engine/agents/tools/infra/scripts/data changes.

## Part A — mockup alignment (items 1–10)

| # | What changed |
|---|----------------|
| 1 | Landing ember glow is `fixed` + `z-0` (no layout band). Hero uses mockup SVG ring. |
| 2 | `HeroCountdown.tsx` ported from `Main.dc.html` — agent icons on ring, labels outside, halos. |
| 3 | `AgentFlowLandingSvg.tsx` from mockup — auditor above row, links, dashed flows, `animateMotion` particles, law + human, legend row. |
| 4 | CTAs `lg:flex-row lg:flex-nowrap`; header GitHub link + live-runs pill from `/api/health`. |
| 5 | `AgentFlowRoomSvg.tsx` + `AgentStage` fill card height with links + particle on active segment; caption bar kept. |
| 6 | `buildPortfolioTiles` — human VEX chip text; ember/amber borders unchanged for reportable/contested. |
| 7 | Key moments: first `rejected` / `needs_more_evidence` with **Why →** and evidence ids; order capped at 4. |
| 8 | Reports KPI **Units in the EU** uses `fleetEuSummary` (total + country list) or “No fleet data” for repo runs. |
| 9 | Reports default-selects first sentence (finding → exploitation → impact) so proof chain shows on load. |
| 10 | Early-warning KPI live `HH:MM:SS` countdown + date subline. |

## Part B — Session R3 (items 11–13)

| # | What changed |
|---|----------------|
| 11 | `RepoInvestigateSection` on landing — URL + CVE, example chips, limits copy, `POST /api/runs` `{ mode, repoUrl, cve }`, API error text, cached redirect. |
| 12 | Investigation header `owner/repo @ sha7` GitHub link; intake notes on engine timeline (`Fetched N files`, `Resolved N components via deps.dev`); early-exit green banner. |
| 13 | Evidence drawer **View on GitHub ↗** + `dependencyPathForEvidence` formatting from SBOM excerpts. |

## Shared helpers

- `lib/shared/fleet-display.ts` — `fleetEuSummary`
- `lib/shared/evidence-display.ts` — dependency path + GitHub permalink
- `lib/shared/live-runs.ts` — daily cap constant for UI
- `lib/shared/ui-types.ts` — optional `repo` on payload
- `app/api/health/route.ts` — `liveRunsLeft`

## Verified

- `npm run typecheck && npm run lint && npm test && npm run build` — pass (155 tests)
- Visual: headless Edge screenshots recommended at 1440×2400 `/`, 1440×1700 `/replay/log4shell`, 1440×1300 reports, 375px widths

## Notes

- Landing / room agent stages are SVG ports from `docs/design/mockup/*.dc.html` (SMIL animations; `cz-no-motion` + `prefers-reduced-motion` disable dash animation).
- Header GitHub href is `https://github.com` until a project URL is configured.