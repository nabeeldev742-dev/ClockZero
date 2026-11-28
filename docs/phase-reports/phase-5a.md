# Phase 5a report

## Checklist
| # | Item | Status | Notes / evidence |
|---|---|---|---|
| 1 | Dark incident-command theme | ✅ | `app/globals.css`, `tailwind.config.ts`, `app/layout.tsx` |
| 2 | Semantic status colours + labels | ✅ | `components/investigation/Badge.tsx`, `decisionBadgeTone` |
| 3 | Landing hero + CTAs + fact strip | ✅ | `components/landing/LandingPage.tsx` |
| 4 | GSAP timeline motion | ✅ | `components/investigation/Timeline.tsx` |
| 5 | Matrix cell change + reportable ring | ✅ | `components/investigation/PortfolioMatrix.tsx`, CSS `matrix-reportable-ring` |
| 6 | Clock ignition + countdown roll | ✅ | `ClocksPanel.tsx`, `components/motion/CountdownRoll.tsx` |
| 7 | Evidence drawer slide-in | ✅ | `EvidenceDrawer.tsx` |
| 8 | Spend + fleet count-up | ✅ | `CountUp.tsx`, `lib/shared/fleet-display.ts` |
| 9 | `prefers-reduced-motion` | ✅ | `useMotionSafe.ts`, CSS `@media (prefers-reduced-motion)` |
| 10 | Layer rules respected | ✅ | No edits under `lib/engine`, agents, tools, infra, scripts, `data/` |
| 11 | Dependency `gsap` | ✅ | `package.json` via approved install |

## Verification
- typecheck: pass (`npm run typecheck`)
- lint: pass (`npm run lint`)
- tests: 113 passed (`npm test`)
- build: pass (`npm run build`)
- Manual: open `/replay/log4shell` at desktop and 375px — no console errors (verify in browser)

## Deviations from the spec
- Phase 5 in BUILD_SPEC lists Three.js as optional stretch; this session implements **5a** only (2D theme + GSAP), no 3D toggle.
- `REPORTABLE_CANDIDATE` uses dedicated `reportable` badge tone (orange) instead of generic `danger` (red) for clearer semantics on dark UI.

## Files created or changed
- `app/globals.css`, `app/layout.tsx`, `tailwind.config.ts`
- `components/landing/LandingPage.tsx`
- `components/investigation/*` (Timeline, AgentCard, PortfolioMatrix, ClocksPanel, EvidenceDrawer, InvestigationFooter, Badge)
- `components/motion/*` (CountUp, CountdownRoll, useMotionSafe)
- `components/runs/InvestigationView.tsx`, `ReplayPlayer.tsx`
- `lib/shared/fleet-display.ts`, `lib/shared/view-motion.ts`, `lib/shared/motion.ts`, `lib/shared/investigation-view.ts`
- `package.json` / lockfile (gsap)

## Open issues / risks for the next phase
- Three.js room (Phase 5b) not started; ensure 3D is lazy-loaded and off by default on mobile.
- Replay reset clears timeline motion keys; rapid scrub may skip some entrance effects (by design).

## Cost (if any LLM calls were made)
- None (zero LLM calls).