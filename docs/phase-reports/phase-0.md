# Phase 0 report

## Checklist
| # | Item | Status | Notes / evidence |
|---|---|---|---|
| 1 | `git init` + `.gitignore` | ✅ | `D:/Projects/ClockZero/.git`; `.env*` with `!.env.example`, `node_modules`, `.next`, `.vercel` |
| 2 | Next.js App Router scaffold | ✅ | `create-next-app` in `d:\Projects\clockzero-temp`, copied into repo; `CLAUDE.md` + `docs/` preserved |
| 3 | `tsconfig` strict + `noUncheckedIndexedAccess` | ✅ | `tsconfig.json` |
| 4 | Runtime + dev deps + shadcn init | ⚠️ | `package.json` lists spec deps; `components.json` from shadcn CLI. **`npm install` failed: ENOSPC (disk full)** — new packages (`ai`, `drizzle-orm`, `vitest`, …) not installed yet |
| 5 | `package.json` scripts | ✅ | `dev`, `build`, `start`, `typecheck`, `lint`, `test`, `db:*`, `format` |
| 6 | ESLint layer rules + LITELLM guard | ⚠️ | `eslint.config.mjs` — **lint not run** (missing deps + ENOSPC). Proof: add `import "@/lib/engine/foo"` under `components/`, run `npm run lint`, expect error, remove import |
| 7 | `.env.example` | ✅ | Matches BUILD_SPEC §6 |
| 8 | `llm.ts` + `llm-core.ts` + `PRICE_PER_MTOK` | ✅ | `lib/infra/llm.ts`, `lib/infra/llm-core.ts` |
| 9 | `scripts/smoke.ts` | ✅ | `scripts/smoke.ts` — not executed (no gateway env / incomplete `npm install`) |
| 10 | Neon drizzle client + config | ✅ | `lib/infra/db/client.ts`, `drizzle.config.ts`, placeholder `lib/infra/db/schema.ts` |
| 11 | `/api/health` | ✅ | `app/api/health/route.ts`, `runtime = "nodejs"` |
| 12 | `next.config.ts` headers + tracing | ✅ | CSP, nosniff, referrer; `outputFileTracingIncludes` for `data/**` and prompts |
| 13 | `check-secrets.sh` | ✅ | `scripts/check-secrets.sh` — not run (bash + git grep) |
| 14 | Placeholder landing | ✅ | `app/page.tsx` |
| 15 | Vitest + trivial test | ✅ | `vitest.config.ts`, `tests/phase0.test.ts` |
| 16 | Developer actions | ⚠️ | Listed in chat; smoke / Vercel / GitHub pending developer + disk space for `npm install` |
| 17 | Smoke results in PROGRESS | ⚠️ | Still open until developer runs smoke |

## Verification
- typecheck: **not run** (`tsc` needs full `node_modules` after `npm install`)
- lint: **not run**
- tests: **not run**
- acceptance:
  - `npm run typecheck && npm run lint && npm test` — blocked by ENOSPC on `npm install`
  - `npx tsx scripts/smoke.ts` — developer, after `.env.local` + install
  - Vercel `/api/health` — developer deploy
  - `bash scripts/check-secrets.sh` — developer (Git Bash / WSL)

## Deviations from the spec
- **`LIVE_MODE` in health:** `liveMode` is `true` only when `LIVE_MODE=on` (safer default than treating unset as live).
- **Schema stub:** `lib/infra/db/schema.ts` is empty until Phase 1; `db:migrate` will matter after tables exist.
- **Disk space:** Could not complete `npm install` or run verification commands on the build machine.

## Files created or changed
- Scaffold: `app/`, `public/`, `package.json`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `next.config.ts`, `components.json`
- Infra: `lib/infra/llm.ts`, `lib/infra/llm-core.ts`, `lib/infra/db/client.ts`, `lib/infra/db/schema.ts`, `lib/utils.ts`, `drizzle.config.ts`
- API: `app/api/health/route.ts`, `app/page.tsx`
- Scripts: `scripts/smoke.ts`, `scripts/seed.ts`, `scripts/check-secrets.sh`
- Config: `.env.example`, `.gitignore`, `vitest.config.ts`, `prettier.config.mjs`, `.prettierignore`
- Tests: `tests/phase0.test.ts`
- Placeholders: `data/.gitkeep`, `lib/agents/coordinator/prompt.md`, `components/.gitkeep`

## Open issues / risks for the next phase
- Free disk space, run `npm install`, then `npm run typecheck && npm run lint && npm test`.
- Run ESLint layer proof (temporary forbidden import in `components/`).
- Developer: `.env.local`, smoke table, GitHub + Vercel deploy, health URL.
- Confirm gateway model ids and whether `generateObject` / tool calling pass (record in PROGRESS).
- Remove `d:\Projects\clockzero-temp` if it still exists (duplicate `node_modules` uses disk).

## Validation by Claude Code (28 Nov 2026)
Fixed during validation:
- **Secret exposure:** the untracked file `Untitled` held the real key and was not git-ignored. Added `Untitled*` to
  `.gitignore`. The developer should delete the file.
- **ENOSPC:** drive C was full (npm cache), not D. Installed with `--cache D:\npm-cache`.
- **Vulnerable/incompatible versions:** `next@15.1.0` + `react@19.0` had critical advisories; `ai@4` did not match
  `@ai-sdk/openai-compatible@1`; `drizzle-orm` had a SQL-injection advisory. Upgraded to next 16.4, react 19.3, ai 7,
  openai-compatible 3, zod 4, drizzle-orm 0.45, vitest 5, @types/node 22. `npm audit --omit=dev`: **0 vulnerabilities**
  (4 moderate remain in drizzle-kit's dev-only esbuild).
- `smoke.ts` ported to AI SDK v7 names; per-call `maxOutputTokens`; prints gateway spend from `/key/info`.
- `eslint.config.mjs`: `no-restricted-imports` option shape was invalid (`{ patterns: [...] }`); moved to Next 16
  native flat config.
- `check-secrets.sh`: rewritten (old one flagged every mention, missed untracked files, and printed matching lines).
- Price estimates raised (reason 5/25, fast 1/5 USD per MTok) so the cap trips early; `MAX_OUTPUT_TOKENS` added.

Verified: typecheck ✅ · lint ✅ · tests ✅ (1) · layer-rule proof ✅ (forbidden import in `components/` fails lint)
· check-secrets ✅ (and self-test with a fake key fails as expected).

Still open: smoke run (developer), GitHub + Vercel deploy, `/api/health` on Vercel, first commit.

## Cost (if any LLM calls were made)
- None (smoke not run in this session).