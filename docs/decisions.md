# ClockZero — Architecture decision records (ADRs)

Derived from `docs/BUILD_SPEC.md` §4 and revision 3 items logged in `docs/PROGRESS.md`. Status reflects implementation in the repo.

---

## ADR-001 — Stepwise engine (one action per HTTP request)

**Status:** Accepted  
**Context:** Serverless time limits and hackathon visibility requirements.  
**Decision:** `POST /api/runs/:id/step` runs a single plan step; the browser loops the call.  
**Consequences:** Runs are resumable; timeline updates incrementally; no background worker.

---

## ADR-002 — Code owns the CRA reporting decision

**Status:** Accepted  
**Context:** Legal outcomes must be testable and reproducible.  
**Decision:** `lib/domain/decision.ts` exhaustive table drives `decision.changed`; LLM does not choose reportable vs not.  
**Consequences:** Golden tests can assert rows; agents only supply evidence and VEX inputs.

---

## ADR-003 — Claims must cite evidence; Auditor sees excerpts only

**Status:** Accepted  
**Context:** Prevent confident hallucinations from passing as compliance.  
**Decision:** Claims carry `evidenceIds`; `lib/engine/auditor-build.ts` builds excerpt packs; Auditor prompt forbids reasoning from other agents.  
**Consequences:** Rejections force re-plan with `requiredEvidence`.

---

## ADR-004 — Replay as default demo mode

**Status:** Accepted  
**Context:** $25 shared gateway budget and judging uptime.  
**Decision:** Landing promotes replays; `data/replays/*.json` + `/replay/[scenario]`; progressive reveal (`lib/shared/replay-filter.ts`).  
**Consequences:** Judges can see full UX without live spend; official replay files still **TBD** in repo (record via `scripts/record-replay.ts`).

---

## ADR-005 — Postgres + hash-chained events

**Status:** Accepted  
**Context:** Durable audit trail and resume after refresh.  
**Decision:** Events stored with `seq`, `prevHash`, `hash` (`lib/domain/hashchain.ts`); `events.at` as ISO text [R3] for stable hashing.  
**Consequences:** `GET export?type=evidence-pack` can include `verifyChain` result.

---

## ADR-006 — Regulations as rulebook modules

**Status:** Accepted (CRA only implemented)  
**Context:** Future NIS2/FDA/UK PSTI.  
**Decision:** CRA logic in `lib/domain/rulebooks/cra.ts` pattern (decision table, clocks, templates).  
**Consequences:** Additional rulebooks add files, not agent rewrites.

---

## ADR-007 — Fictional company, public vulnerability data

**Status:** Accepted  
**Context:** Hackathon data rule.  
**Decision:** Nordwerk demo under `data/`; live OSV/KEV/EPSS; fleet/incidents labelled SIMULATED.  
**Consequences:** No real customer data; supplier note is a deliberate false lead in Scenario A.

---

## ADR-008 — Browser-driven live runs [R3]

**Status:** Accepted  
**Context:** Simpler ops than server-side job queue.  
**Decision:** Remove reliance on server push; client drives `POST /step` with busy back-off.  
**Consequences:** Tab close pauses spend; engine lock serialises steps per run.

---

## ADR-009 — CVE-level KNOWN_EXPLOITED + KEV for E2 [R3]

**Status:** Accepted  
**Context:** Auditor rules originally rejected all KEV claims with `releaseId`, blocking reportability.  
**Decision:** Intel emits one CVE-level `KNOWN_EXPLOITED` claim; E2 satisfied by KEV alone when EUVD unavailable.  
**Consequences:** Scenario A can reach reportable state; EUVD chip shows grey `unavailable` when API 403.

---

## ADR-010 — Engine-authored deterministic VEX claims [R3]

**Status:** Accepted  
**Context:** Reports and CSAF need stable VEX before reporting.  
**Decision:** `lib/engine/vex-engine.ts` writes accepted `EXPOSURE` claims as `agent: "engine"`.  
**Consequences:** Timeline shows grey engine cards; agents still investigate where required.

---

## ADR-011 — Skip Investigator without E2 [R3]

**Status:** Accepted  
**Context:** Scenario B must finish quickly.  
**Decision:** Releases with E1 but no E2 skip Investigator; engine sets `under_investigation` VEX.  
**Consequences:** `no-false-alarm` asserts NOT_REPORTABLE without long code search.

---

## ADR-012 — LiteLLM spend meter + estimated fallback [R3]

**Status:** Accepted  
**Context:** Accurate cap vs development estimates.  
**Decision:** `overSpendCap` prefers gateway `/key/info`; per-run `spendUsd` accumulated in DB.  
**Consequences:** `run.paused_budget` when cap hit with `LIVE_MODE=on`.

---

## ADR-013 — Layer boundaries enforced in ESLint

**Status:** Accepted  
**Context:** Agents must not become “prompts with DB access.”  
**Decision:** Presentation imports only `lib/shared` (+ domain display helpers); API is the seam.  
**Consequences:** UI types duplicated in `lib/shared/ui-types.ts` fed by `apiEvents()`.

---

## ADR-014 — Structured output strategy on Sonnet [R3]

**Status:** Accepted (documented in Phase 0 progress)  
**Context:** Bedrock rejects forced native tool/structured mode on Sonnet in this gateway.  
**Decision:** JSON-in-text + Zod parse for Sonnet; native `Output.object` where gateway allows (Haiku).  
**Consequences:** `lib/agents/structured-call.ts` handles both paths; smoke script validates.

---

## ADR-015 — EUVD best-effort, no fabricated snapshot [R3]

**Status:** Accepted  
**Context:** ENISA EUVD returned HTTP 403 from dev network (Phase 0 research).  
**Decision:** `euvd.lookup` returns `unavailable`; no `data/snapshots` EUVD file; E2 does not require EUVD.  
**Consequences:** Submission and demo copy say “KEV and EPSS (EUVD when reachable)”. Vercel reachability: **TBD**.