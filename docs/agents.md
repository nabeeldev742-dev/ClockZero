# ClockZero — Agents

Six LLM agents plus deterministic **engine** steps. Tool allowlists: `lib/tools/registry.ts` → `toolsFor(agentId)`.

Models (SSI LiteLLM, from `lib/infra/llm-core.ts`):

| Slot | Gateway model id | Used by |
|---|---|---|
| `reason` | `claude-sonnet-5-5` | Coordinator, Investigator, Reporting, Auditor |
| `fast` | `claude-haiku` | Intel, Verifier |

Every call sets `maxOutputTokens` from `MAX_OUTPUT_TOKENS` (currently 4000 per slot). Structured outputs use Zod schemas in `lib/agents/schemas.ts` via `structuredAgentCall` (`lib/agents/structured-call.ts`).

---

## Coordinator

| | |
|---|---|
| **Role** | Initial plan and re-plans after audit rejections or new evidence |
| **Input** | `CoordinatorInput`: CVE, alert summary, portfolio summary, run state, triggers |
| **Output** | `CoordinatorOutput`: `steps: PlanStep[]`, `rationale` |
| **Tools** | None |
| **Prompt** | Inline in `lib/agents/coordinator/agent.ts` + optional `prompt.md`; default pipeline in BUILD_SPEC §12.3 |

Plan steps name an `agent`, `releaseIds`, `task`, `reason`, and track `status`. The engine executes steps in plan order (not a hard-coded pipeline).

---

## Intel Analyst

| | |
|---|---|
| **Role** | Map SBOM/OSV/KEV/EUVD/EPSS/incidents to claims and short release summaries |
| **Input** | `IntelInput`: CVE, release id list |
| **Output** | `IntelOutput`: `claims[]`, `releaseSummaries[]` |
| **Tools** | `sbom.components`, `osv.query`, `kev.lookup`, `euvd.lookup`, `epss.score`, `fleet.count`, `incidents.list` |
| **Pattern** | Tool loop (`runToolLoop`) then structured JSON pass |

Rules (from agent code): `COMPONENT_PRESENT` only when OSV reports `matchesAlertCve`; one CVE-level `KNOWN_EXPLOITED` when KEV lists the CVE; `PRODUCT_EXPLOITATION` only with incident evidence; EPSS never sole proof of exploitation.

---

## Exposure Investigator

| | |
|---|---|
| **Role** | Per release with E1 + E2, read product code and set VEX |
| **Input** | `InvestigatorInput`: release, CVE, prior claims/evidence excerpts, supplier advisory text |
| **Output** | Single `EXPOSURE` claim with `vex`, `evidenceIds`, optional `counterEvidenceIds` |
| **Tools** | `code.list`, `code.search`, `code.read` |
| **Pattern** | Tool loop (Sonnet) then structured claim |

Runs only for releases the plan assigns (engine skips investigator when no E2 — Scenario B).

---

## Remediation Verifier

| | |
|---|---|
| **Role** | Propose fixed component version and verification plan for affected releases |
| **Input** | `VerifierInput`: release, CVE, exposure context |
| **Output** | `REMEDIATION` claim, `targetPurl`, `changeSummary`, `verification` |
| **Tools** | `osv.query`, `osv.vuln` (confirm fix version not vulnerable to alert CVE) |
| **Model** | `fast` |

---

## Reporting Officer

| | |
|---|---|
| **Role** | Draft early warning, notification, and user advisory with sentence-level claim citations |
| **Input** | `ReportingInput`: accepted claims, fleet text, clock deadlines |
| **Output** | `ReportingOutput`: `reports[]` (`ReportDraft`) |
| **Tools** | None |

Auditor later reviews each sentence against cited claims (and engine facts for clock/fleet wording).

---

## Auditor

| | |
|---|---|
| **Role** | Independent check: evidence backs wording; no release-specific exploitation claim without E4/E3 |
| **Input** | `AuditorInput`: scope, items (claims and/or report sentences), evidence excerpts only |
| **Output** | `AuditorOutput`: verdict per `targetId` (`accepted` / `rejected` / `needs_more_evidence`) |
| **Tools** | None |

Rejections update claim status and feed Coordinator `triggers` for re-investigation.

---

## Engine (deterministic)

Not an LLM agent. `lib/engine/step.ts` emits:

- Deterministic VEX claims (`agent: "engine"`) after Intel/auditor phases
- CRA decisions from `lib/domain/decision.ts`
- Clock start when a release becomes `REPORTABLE_CANDIDATE`
- SIMULATED incident injection (`INC-0007`) on `log4shell` live runs for gateway 3.1

Auditor and reports consume these as accepted facts.

---

## Observability

Each agent step emits `agent.started`. Tool loops emit `tool.called` and `tool.result` with durations. All agent I/O is validated with Zod at boundaries; invalid output gets one repair attempt (engine policy) before `step.failed`.

Contract tests: `tests/agents/*.test.ts` with fixtures under `tests/fixtures/llm/`. Recording: `scripts/run.ts --record` (developer-only, costs money).