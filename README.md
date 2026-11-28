# ClockZero

**Every second counts. Every claim needs proof.**

Evidence-driven incident desk for the EU Cyber Resilience Act (CRA): when a vulnerability is actively exploited, manufacturers must report within 24 hours. ClockZero's agents investigate a fictional portfolio (Nordwerk Heizsysteme GmbH), cite public evidence and product code, and draft reports for human approval. The reporting **decision table** is deterministic code; the LLM gathers and phrases evidence.

| | |
|---|---|
| **Live demo URL** | TBD (Vercel deploy not verified in `docs/PROGRESS.md` yet) |
| **Demo video** | TBD |
| **Repo** | Public ClockZero repository (see remote after push) |

## Try it

1. **Replay (default, no model spend):** open `/` and click **Run the Log4Shell drill** or **Run a non-exploited alert** when `data/replays/<scenario>.json` exists (otherwise the landing page shows "Recording coming soon").
2. **Live run:** requires `LIVE_MODE=on`, Neon DB, and LiteLLM env vars. The landing **Run live** button calls `POST /api/runs` and opens `/runs/<id>`.

Local:

```bash
npm install --cache D:\npm-cache   # or default npm cache
cp .env.example .env.local         # fill DATABASE_URL, LITELLM_* — never commit .env.local
npm run db:migrate
npm run db:seed
npm run dev
```

Quality gates: `npm run typecheck && npm run lint && npm test` (currently **109** tests, 27 files — see phase reports).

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

**Data flow:** Browser → Next.js API routes (`app/api/*`) → engine (`lib/engine`) → agents (`lib/agents`) with tools (`lib/tools`) and domain rules (`lib/domain`). UI (`app/`, `components/`) reads snapshots via `GET /api/runs/:id/events` or replay JSON; it does not import engine, agents, tools, or infra (enforced by ESLint).

```mermaid
sequenceDiagram
  participant UI as Browser UI
  participant API as API routes
  participant Eng as Engine step
  participant Ag as Agents + tools
  participant DB as Neon Postgres
  UI->>API: POST /runs (live) or GET /api/replays/:scenario
  loop each step
    UI->>API: POST /step
    API->>Eng: executeRunStep
    Eng->>Ag: one plan step / agent action
    Ag-->>Eng: claims, reports, tool events
    Eng->>DB: append events, persist state
    UI->>API: GET /events?after=
    API-->>UI: timeline + snapshot fields
  end
```

Details: [docs/architecture.md](docs/architecture.md).

## Agents

| Agent | Model (gateway id) | Tools | Output |
|---|---|---|---|
| Coordinator | `claude-sonnet-5-5` | none | `PlanStep[]` + rationale |
| Intel Analyst | `claude-haiku` | SBOM, OSV, KEV, EUVD, EPSS, fleet, incidents | `ClaimDraft[]` + release summaries |
| Exposure Investigator | `claude-sonnet-5-5` | code list / search / read | one `EXPOSURE` claim per release |
| Remediation Verifier | `claude-haiku` | OSV query + vuln | `REMEDIATION` claim + verification |
| Reporting Officer | `claude-sonnet-5-5` | none | up to 3 report drafts |
| Auditor | `claude-sonnet-5-5` | none | `AuditVerdict` per item |
| Engine (not LLM) | — | deterministic VEX, CRA decision table, clocks | events + accepted claims |

Prompts live in `lib/agents/*/prompt.md`. Contracts: [docs/agents.md](docs/agents.md).

## Evidence levels

| Level | Question | Acceptable sources (demo) |
|---|---|---|
| **E1** | Vulnerable component in this release? | SBOM + OSV match for alert CVE |
| **E2** | Exploited anywhere in the world? | CISA KEV (CVE-level); EUVD only when API reachable |
| **E3** | Exploitable in this release? | Quoted code / config lines (`code.read`) |
| **E4** | This release exploited? | Incident record (SIMULATED in demo, e.g. INC-0007) |

EPSS is for prioritisation only and **never** satisfies E2. The Auditor rejects wording that over-claims exploitation or reachability without E4/E3 evidence.

## Safety and budget design

| Control | Implementation |
|---|---|
| Replay default | `/replay/[scenario]` loads `data/replays/*.json`; no LLM |
| `LIVE_MODE` | Off unless `LIVE_MODE=on` → `POST /api/runs` with `mode: live` returns 503 |
| Daily live caps | `LIVE_RUNS_PER_IP_PER_DAY`, `LIVE_RUNS_PER_DAY` in env; `lib/infra/ratelimit.ts` |
| Spend cap | `SPEND_CAP_USD` (default 15) vs gateway `/key/info` in `lib/engine/spend.ts` |
| Output token ceiling | `MAX_OUTPUT_TOKENS` in `lib/infra/llm-core.ts` on every call |
| Secrets | LiteLLM key only in `.env.local` / Vercel env; `scripts/check-secrets.sh` |
| Audit trail | Hash-chained `events` in Postgres (`lib/domain/hashchain.ts`) |
| Tests | Vitest with **no real LLM** in `npm test`; live only via `scripts/smoke.ts`, `scripts/run.ts`, or the app |

**Measured run costs (development, gateway meter):** Scenario B assert pass ≈ **$0.122** (phase 3b report). Scenario A full live runs ≈ **$0.47–0.52** per attempt documented in `docs/PROGRESS.md`. Golden production numbers: **TBD** after final assert runs and deploy.

## Scenarios

| Scenario | CVE | Purpose |
|---|---|---|
| `log4shell` | CVE-2021-44228 | KEV-listed; INC-0007 injection; reportable path |
| `no-false-alarm` | CVE-2024-29041 | Not in KEV; portal E1 only; fast NOT_REPORTABLE |

Demo data: fictional company and code under `data/`; vulnerability intel from live OSV/KEV/EPSS (EUVD often `unavailable` — see `docs/PROGRESS.md`).

## Documentation map

| Doc | Contents |
|---|---|
| [docs/BUILD_SPEC.md](docs/BUILD_SPEC.md) | Full build specification |
| [docs/architecture.md](docs/architecture.md) | Layers, run lifecycle, events |
| [docs/agents.md](docs/agents.md) | Agent roles, schemas, prompts |
| [docs/decisions.md](docs/decisions.md) | Architecture decision records |
| [docs/demo-script.md](docs/demo-script.md) | 90s judge walkthrough + deck outline |
| [docs/PROGRESS.md](docs/PROGRESS.md) | Implementation log and live-run results |
| `/about` | Problem, evidence, safety, sources |

## Roadmap

From BUILD_SPEC §18: continuous advisory triage; CRA Annex I release gate (2027); real SBOM intake; more rulebooks (NIS2, FDA, UK PSTI); integrations (Dependency-Track, Jira, Slack); multi-tenant agencies. Phase 5 (stretch): GSAP motion and optional Three.js view over the same event stream.

## Agent-A-Thon

Solo entry for SSI Agent-A-Thon 2026. Stack: Next.js 16, React 19, Vercel AI SDK 7, Drizzle + Neon, Vitest. Gateway models: `claude-sonnet-5-5`, `claude-haiku` via SSI LiteLLM (`LITELLM_BASE_URL` in `.env.example` — never commit the key).