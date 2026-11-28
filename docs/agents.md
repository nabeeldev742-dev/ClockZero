# ClockZero — Agents

Six LLM agents plus deterministic **engine** work in `lib/engine/step.ts`. Tools: `lib/tools/registry.ts` → `toolsFor(agentId)`.

## Models (`lib/infra/llm-core.ts`)

| Slot | Gateway id | Agents |
|---|---|---|
| `reason` | `claude-sonnet-5-5` | Coordinator, Investigator, Reporting, Auditor |
| `fast` | `claude-haiku` | Intel, Verifier |

Every model call sets `maxOutputTokens` to **4000** (`MAX_OUTPUT_TOKENS`).

## Prompts

`lib/agents/load-prompt.ts` loads **`_shared-rules.md` + `<agentId>/prompt.md`**. All structured agents use this as the **system** prompt via `structuredAgentCall()` (`lib/agents/structured-call.ts`). Per-turn user text is built in each `agent.ts` (e.g. Coordinator `buildPrompt()`, Intel research + structured passes).

Coordinator has no tools. Intel adds a research user block; Investigator/Verifier use tool loops first.

## Structured output and tools

- **Structured:** `lib/infra/llm-structured.ts` — model returns JSON in text; Zod validate; **one repair** call on failure. Used because this gateway’s Sonnet path rejects forced structured/tool choice.
- **Tool loops:** `lib/agents/tool-loop.ts` — `generateText` with `tools` and `stopWhen: isStepCount(n)`; **auto** tool choice only (`lib/agents/ai-tools.ts`).
- **Evidence ledger:** Intel, Investigator, and Verifier append only ids their tools returned; final structured call gets `formatEvidenceLedger(ledger)` (id, tool, input, excerpt). Citations outside the ledger are invalid.

## Per agent

### Coordinator

- **Output:** `CoordinatorOutput` — `steps: PlanStep[]`, `rationale`
- **Tools:** none
- **Note:** Engine executes the plan; safety nets can append reporting/audit steps. Empty `releaseIds` means “all releases” for steps that support it.

### Intel Analyst

- **Tools:** `sbom.components`, `osv.query`, `kev.lookup`, `euvd.lookup`, `epss.score`, `fleet.count`, `incidents.list`
- **Pattern:** tool loop → structured `IntelOutput` (claims + release summaries)
- **Rules (prompt + schema):** CVE-level `KNOWN_EXPLOITED` with KEV; `COMPONENT_PRESENT` only with `matchesAlertCve`; EUVD optional; EPSS never proves E2 alone.

### Exposure Investigator

- **Tools:** `code.list`, `code.search`, `code.read`
- **Output:** one `EXPOSURE` claim (`InvestigatorOutput`)
- **Engine gate:** runs only for `releasesNeedingInvestigator()` — release has E1, CVE has E2, no accepted non-engine exposure claim yet, engine VEX not `under_investigation` (`lib/engine/vex-engine.ts`). Coordinator cannot schedule investigation for releases the engine will skip.

### Remediation Verifier

- **Tools:** `osv.query`, `osv.vuln`
- **Output:** `REMEDIATION` claim + verification metadata

### Reporting Officer

- **Tools:** none
- **Output:** up to three `ReportDraft`s with sentence-level `claimIds`

### Auditor

- **Tools:** none
- **Input built by engine** (`auditor-build.ts`), not task wording: proposed claims **or** unaudited sentences on current drafts; report mode adds accepted cited claims, evidence excerpts, and engine facts (decisions, clock deadlines, SIMULATED fleet).
- **Output:** `AuditVerdict` per item; rejections → `replan.triggered`

### Engine (not LLM)

Deterministic VEX claims, CRA decisions, clocks, plan patches, incident injection. See `lib/engine/vex-engine.ts`, `step.ts`.

## Tests and live calls

| Surface | LLM |
|---|---|
| `npm test` | fixtures only |
| `scripts/smoke.ts` | 1 call per model |
| `scripts/run.ts` | full live loop |
| App live room | per step |

Replay files: `scripts/record-replay.ts` after a finished, chain-valid run.