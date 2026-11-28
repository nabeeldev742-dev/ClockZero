# ClockZero — Architecture decision records

From `docs/BUILD_SPEC.md` §4 and **spec deviations** recorded in `docs/PROGRESS.md`. Status = implemented unless noted.

---

## ADR-001 — One HTTP request per engine step

**Decision:** `POST /api/runs/:id/step` runs one plan step; browser or `scripts/run.ts` loops.  
**Why:** Serverless time limits, visible timeline, resume on refresh.

## ADR-002 — Code owns the CRA reporting decision

**Decision:** `lib/domain/decision.ts` → `decision.changed`; LLM does not pick reportable vs not.

## ADR-003 — Claims cite evidence; Auditor sees excerpts

**Decision:** `evidenceIds` on claims; `auditor-build.ts` supplies excerpts, not other agents’ reasoning.

## ADR-004 — Replay default for judging

**Decision:** `/replay/[scenario]` + `record-replay.ts`; progressive reveal in `replay-filter.ts`. Official JSON in repo: **TBD**.

## ADR-005 — Hash-chained events in Postgres

**Decision:** `lib/domain/hashchain.ts`; `events.at` stored as ISO text for stable hashes [R3].

## ADR-006 — Rulebooks as modules

**Decision:** CRA in `lib/domain/rulebooks/cra.ts`; other regimes would add modules.

## ADR-007 — Fictional Nordwerk, public CVE intel

**Decision:** Demo under `data/`; live OSV/KEV/EPSS; SIMULATED fleet/incidents labelled in UI.

## ADR-008 — Browser-driven live runs [R3]

**Decision:** Client loops `POST /step`; tab close pauses spend; engine lock per run.

## ADR-009 — CVE-level KNOWN_EXPLOITED (spec deviation) [R3]

**Context:** Auditor rules would reject KEV claims tied to a release, so E2 could never hold.  
**Decision:** Intel emits **one CVE-level** `KNOWN_EXPLOITED` claim (no `releaseId`); KEV satisfies E2 when EUVD is down.  
**Evidence:** `docs/PROGRESS.md` spec revision 3 #1; live-run debugging in phase 3b.

## ADR-010 — Engine-written deterministic VEX (spec deviation) [R3]

**Context:** Reports/CSAF need stable per-release VEX before reporting.  
**Decision:** `lib/engine/vex-engine.ts` emits accepted `EXPOSURE` claims with `agent: "engine"`.  
**Evidence:** PROGRESS spec revision 3 #3.

## ADR-011 — Investigator only for E1 + E2 (engine-enforced)

**Decision:** `releasesNeedingInvestigator()` filters releases regardless of Coordinator wording; no E2 → no Investigator (Scenario B fast path).  
**Evidence:** PROGRESS #4; `lib/engine/step.ts` + `vex-engine.ts`.

## ADR-012 — Gateway `/key/info` as spend meter

**Decision:** `lib/engine/spend.ts` `overSpendCap` compares `SPEND_CAP_USD` to gateway spend when live; `scripts/run.ts` also stops a single run at **$2** on the same meter.

## ADR-013 — ESLint layer boundaries

**Decision:** Presentation → API only; agents → no DB import.

## ADR-014 — JSON-in-text structured output + one repair

**Decision:** `lib/infra/llm-structured.ts`; no forced `tool_choice` on this gateway (Sonnet/Bedrock).  
**Evidence:** Phase 0 progress — native structured output fails on Sonnet.

## ADR-015 — EUVD best-effort, no snapshot (spec deviation) [R3]

**Context:** ENISA EUVD returned HTTP 403 from dev; snapshot content unverified.  
**Decision:** `euvd.lookup` → `unavailable`; **no** EUVD file in `data/snapshots/`; E2 from KEV alone.  
**Evidence:** PROGRESS phase 0 research; spec revision 3 #8.

## ADR-016 — Evidence ledger for tool agents

**Decision:** Intel, Investigator, Verifier final calls receive `formatEvidenceLedger()` — only tool-returned ids may be cited (`tool-loop.ts`).

## ADR-017 — Auditor scope from run state

**Decision:** Engine picks claims vs report sentences; report audits include engine facts (decisions, clock, fleet) in `buildAuditorForReports()`.

## ADR-018 — Engine plan safety nets

**Decision:** Append reporting/audit if plan ends incomplete; retry failed steps twice then skip; cap re-plans per release at 3 → escalation; empty `releaseIds` = all targets; logged `plan.created` from `engine`.

## ADR-019 — Servicetool `build.gradle` data fix (spec deviation)

**Context:** Original demo file ran `stripJndiLookup` on a jar the Gradle build never produced; live Investigator correctly challenged it.  
**Decision:** `data/code/nw-servicetool/1.4/build.gradle` strips `JndiLookup` from the **shadowJar** output the release actually ships.  
**Evidence:** `docs/PROGRESS.md` Phase 3B “Spec deviation (data)”.

## ADR-020 — Raised free-text schema limits (spec deviation)

**Context:** Long Auditor rejection reasons and Coordinator rationales hit Zod max lengths and failed the step.  
**Decision:** Raised limits in `lib/shared/schemas.ts` / agent schemas (e.g. claim statement, audit reason, plan task, rationale — see PROGRESS §11.3 deviation list).  
**Evidence:** PROGRESS Phase 3B table (run A #4).

## ADR-021 — Final-report clock anchor [R3]

**Decision:** `lib/domain/clock.ts` — 14-day final report deadline from `max(fixAvailableAt, awarenessAt)` so deadlines are never before early warning when fix predates awareness.