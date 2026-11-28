# ClockZero — Demo script

For hackathon judges and a 90-second live walkthrough. URLs assume production deploy at **`https://<vercel-url>` (TBD)** — replace before presenting.

## Submission summary (portal text)

> ClockZero is an evidence-driven incident desk for the EU Cyber Resilience Act, whose 24-hour reporting duty for actively exploited vulnerabilities began on 11 September 2026. Given an alert such as Log4Shell, six Claude agents investigate a manufacturer's product portfolio. The Coordinator plans and re-plans; the Intel Analyst maps components and exploitation evidence from OSV, CISA KEV and EPSS (ENISA EUVD when reachable); the Exposure Investigator reads product code to set a VEX status per release with quoted lines; the Remediation Verifier proposes and rescans a fix; the Reporting Officer drafts the 24- and 72-hour reports; an independent Auditor rejects any claim without evidence, sending work back for reinvestigation. Code, not the LLM, applies the reporting decision table, and every output is a draft for human approval. The demo company and its incident are fictional and labelled SIMULATED; all vulnerability data is live and public. Click "Run the Log4Shell drill" to watch the full investigation.

*(EUVD wording per BUILD_SPEC [R3]: dev/probe saw HTTP 403; no invented EUVD snapshot.)*

---

## 90-second walkthrough (replay)

**Prep:** Ensure `data/replays/log4shell.json` is deployed (`npm run record-replay <runId>` after an assert-passing Scenario A run — **TBD** in repo). Total time target: under 2 minutes including reports.

| Time | Action | What to say / what judges see |
|---|---|---|
| 0:00 | Open `/` | Headline + CRA fact strip (24h / fines / PwC 3% self-assessment). |
| 0:10 | Click **Run the Log4Shell drill** | Explain: replay, zero API spend, original event timing. |
| 0:20 | Set **2×** if long | Timeline cards: Intel tool chips, Coordinator plan visible in API data. |
| 0:35 | Point at **portfolio matrix** | VEX and decision chips appear per release as events play; click a cell → evidence drawer. |
| 0:45 | Open **Evidence drawer** | CODE excerpt with file:line, SIMULATED badge on fleet/incident where applicable. |
| 0:55 | **Clocks panel** | 24h / 72h UTC deadlines after reportable decision; note replay confirm is local-only. |
| 1:05 | **View reports →** | Tabs: early warning, notification, user advisory; DRAFT watermark; hover sentence → claim/evidence chips. |
| 1:20 | **CSAF VEX** tab + downloads | JSON export from recording; evidence pack download in replay mode. |
| 1:30 | Optional: `/replay/no-false-alarm` | Fast path: NOT_REPORTABLE, “Not required” on early tabs. |

**Do not** start a live run during judging unless `LIVE_MODE=on` and budget headroom confirmed (`docs/PROGRESS.md` gateway total was **$1.67 / $25** on 28 Nov — refresh before demo).

---

## 10-slide outline

1. **Title** — ClockZero: CRA incident desk under a 24-hour clock.  
2. **Problem** — “Does this exploited CVE affect our releases?” manual today; fines to €15M / 2.5%.  
3. **Evidence levels** — E1–E4 diagram (SBOM → KEV → code → SIMULATED incident).  
4. **Agents** — Six roles + engine; table from README; Auditor rejection → re-plan.  
5. **Architecture** — Mermaid from README: browser → API → engine → agents/tools → Neon.  
6. **Deterministic law** — Decision table in code; LLM gathers, does not legislate.  
7. **Live demo flow** — Screenshot or GIF of investigation room (**TBD** asset).  
8. **Reports & exports** — Drafts, human approve, CSAF VEX JSON.  
9. **Safety & budget** — Replay default, caps, hash chain, no secrets in repo (`check-secrets.sh`).  
10. **Roadmap** — Daily triage, release gate 2027, integrations; Phase 5 3D optional.

Speaker notes: link `/about` for CRA reporting URL, penalties page, and PwC source disclaimer.

---

## CLI validation (developer, not live demo)

| Command | Purpose |
|---|---|
| `npm run typecheck && npm run lint && npm test` | 109 tests, no LLM |
| `npx tsx scripts/probe.ts --offline` | Tool + snapshot sanity |
| `npx tsx scripts/run.ts --assert` | Golden Scenario A/B (**TBD** final pass on production DB) |
| `npx tsx scripts/record-replay.ts <runId>` | Write `data/replays/<scenario>.json` |
| `bash scripts/check-secrets.sh` | No key in git history |

---

## Definition of done cross-check (§19)

Reference `docs/BUILD_SPEC.md` §19. Current evidence from phase reports:

| Item | Status |
|---|---|
| typecheck + lint + test green on main | ✅ (109 tests, phase 4b) |
| Replay A & B end-to-end on production | ⚠️ **TBD** — JSON files not committed; player implemented |
| One live run on production | ⚠️ **TBD** — Vercel + `LIVE_MODE` open |
| README + docs complete | ✅ this phase (draft) |
| `/about` live | ✅ implemented; deploy URL **TBD** |
| Spend under $15 at freeze | ⚠️ **TBD** at judging time |
| Phase 5 3D/GSAP | Not started (stretch) |