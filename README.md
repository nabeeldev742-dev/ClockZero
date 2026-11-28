# ClockZero

**Every second counts. Every claim needs proof.**

Evidence-driven incident desk for the EU Cyber Resilience Act (CRA): agents investigate a fictional portfolio (Nordwerk Heizsysteme GmbH), cite evidence, and draft reports for human approval. The **reporting decision table** is deterministic code (`lib/domain/decision.ts`); models gather and phrase evidence.

| | |
|---|---|
| **Live demo URL** | TBD |
| **Demo video** | TBD |

## Try it (judge)

1. **Replay (no LLM):** `/` → **Run the Log4Shell drill** or **non-exploited alert** when `data/replays/<scenario>.json` exists (else “Recording coming soon”).
2. **Live:** requires `LIVE_MODE=on` and gateway env on the server; landing **Run live** → `POST /api/runs` → `/runs/<id>`.

## Run locally

1. Copy `.env.example` → `.env.local` and set:
   - `DATABASE_URL` (Neon Postgres)
   - `LITELLM_API_KEY`, `LITELLM_BASE_URL`
   - Optional: `LIVE_MODE`, `SPEND_CAP_USD`, `LIVE_RUNS_PER_IP_PER_DAY`, `LIVE_RUNS_PER_DAY` (see `.env.example`)
2. `npm install`
3. `npm run db:migrate` → `npm run db:seed`
4. `npx tsx scripts/smoke.ts` (one cheap call per model; costs money)
5. `npx tsx scripts/run.ts --scenario log4shell --assert` (full live run + golden checks; costs money)
6. `npm run dev` → http://localhost:3000

Quality gates: `npm run typecheck && npm run lint && npm test` (test count on final `main`: **TBD**). `npm test` uses fixtures only — no real LLM.

**Scripts:** `smoke.ts`, `probe.ts`, `seed.ts`, `fetch-snapshots.ts`, `run.ts` (`--scenario`, `--assert`; gateway budget before/after; **$2** hard stop per run; stops on first failed step; retries transient DB errors), `last-run.ts`, `inspect-run.ts`, `check-db.ts`, `check-db-idle.ts`, `record-replay.ts` (refuses unfinished runs or broken hash chains unless `--out`), `check-secrets.sh`. Replays: **`record-replay.ts` only** (no `run.ts --record`).

## Architecture (overview)

```mermaid
flowchart LR
  A[Alert: CVE] --> C[Coordinator]
  C --> I[Intel Analyst]
  I --> X[Exposure Investigator]
  X --> AU{Auditor}
  AU -- rejected --> C
  N[New evidence: SIMULATED incident] --> C
  AU -- accepted --> V[Remediation Verifier]
  V --> R[Reporting Officer]
  R -. drafts audited .-> AU
  R --> H[Human approval]
  H --> O[Drafts + CSAF VEX]
```

Browser → `app/api/*` → `lib/engine` → agents + tools + domain. UI and components call APIs or `/api/replays/*` only (ESLint blocks engine/infra/tools/agents imports). Details: [docs/architecture.md](docs/architecture.md).

## Agents (summary)

| Agent | Model | Tools |
|---|---|---|
| Coordinator | `claude-sonnet-5-5` | — |
| Intel | `claude-haiku` | SBOM, OSV, KEV, EUVD, EPSS, fleet, incidents |
| Investigator | `claude-sonnet-5-5` | code list / search / read |
| Verifier | `claude-haiku` | OSV query / vuln |
| Reporting | `claude-sonnet-5-5` | — |
| Auditor | `claude-sonnet-5-5` | — |
| Engine | — | VEX, decision table, clocks |

Prompts: `lib/agents/<id>/prompt.md` + `lib/agents/_shared-rules.md` via `loadAgentPrompt()`. Full contracts: [docs/agents.md](docs/agents.md).

**Investigator scope:** only releases with **E1 and E2** (`releasesNeedingInvestigator` in `lib/engine/vex-engine.ts`) — enforced by the engine, not by plan text alone. Empty `releaseIds` on a step means all scenario releases.

## Evidence levels

| Level | Meaning |
|---|---|
| **E1** | Vulnerable component in release (SBOM + OSV) |
| **E2** | Known exploitation (CVE-level; KEV; EUVD when reachable) |
| **E3** | Code-level exposure (quoted `code.read`) |
| **E4** | Product exploitation (SIMULATED incidents in demo) |

EPSS never satisfies E2.

## Safety and budget

| Control | Where |
|---|---|
| Replay default | `/replay/[scenario]`, no model calls |
| `LIVE_MODE` | `lib/engine/spend.ts` — live runs 503 when off |
| Live rate limits | `lib/infra/ratelimit.ts` |
| Global spend cap | `SPEND_CAP_USD` vs gateway **`/key/info`** (`lib/engine/spend.ts`) |
| Per-call output cap | `MAX_OUTPUT_TOKENS` = **4000** (`lib/infra/llm-core.ts`) |
| Dev run script cap | `scripts/run.ts` stops at **$2** on gateway meter |
| Hash chain | `lib/domain/hashchain.ts` |

Golden-run cost and production acceptance: **TBD** (see `docs/PROGRESS.md` for work-in-progress live runs).

## Docs

[architecture](docs/architecture.md) · [agents](docs/agents.md) · [decisions](docs/decisions.md) · [demo-script](docs/demo-script.md) · [BUILD_SPEC](docs/BUILD_SPEC.md) · [PROGRESS](docs/PROGRESS.md) · `/about`