# ClockZero — Demo script

Production URL: **TBD**. Replace before judging.

## Submission summary (portal)

> ClockZero is an evidence-driven incident desk for the EU Cyber Resilience Act, whose 24-hour reporting duty for actively exploited vulnerabilities began on 11 September 2026. Given an alert such as Log4Shell, six Claude agents investigate a manufacturer's product portfolio. The Coordinator plans and re-plans; the Intel Analyst maps components and exploitation evidence from OSV, CISA KEV and EPSS (ENISA EUVD when reachable); the Exposure Investigator reads product code to set a VEX status per release with quoted lines; the Remediation Verifier proposes and rescans a fix; the Reporting Officer drafts the 24- and 72-hour reports; an independent Auditor rejects any claim without evidence, sending work back for reinvestigation. Code, not the LLM, applies the reporting decision table, and every output is a draft for human approval. The demo company and its incident are fictional and labelled SIMULATED; all vulnerability data is live and public. Click "Run the Log4Shell drill" to watch the full investigation.

---

## 90-second replay walkthrough

**Prep:** `data/replays/log4shell.json` on the server (**TBD** — record with `npx tsx scripts/record-replay.ts <runId>` after assert-passing `awaiting_approval` run with valid hash chain).

| Time | Do | Say |
|---|---|---|
| 0:00 | `/` | CRA problem + fact strip |
| 0:10 | **Log4Shell drill** | Replay of a real run, no API spend; real event order, idle time shortened (~72 s at 1×, 36 s at 2×) |
| 0:25 | Timeline + tools | Agents chose tools; rejections re-plan |
| 0:40 | Matrix → drawer | VEX/decision; evidence with SIMULATED where marked |
| 0:55 | Clocks | 24h/72h; final due **14d after max(fix, awareness)**; replay confirm is local-only |
| 1:05 | Reports | DRAFT watermark; hover → claims/evidence |
| 1:20 | CSAF + downloads | From recording blobs in replay mode |
| 1:30 | Optional Scenario B replay | No E2 → no code investigation path |

Avoid live runs on stage unless `LIVE_MODE=on`; gateway budget at freeze: **TBD**.

---

## 10 slides (outline)

1. Title — CRA 24h clock, evidence not confidence  
2. Problem — “Does it affect our releases?”  
3. Evidence E1–E4  
4. Six agents + engine; Auditor loop  
5. Architecture (README Mermaid)  
6. Law in code (decision table)  
7. Screenshot/GIF **TBD**  
8. Drafts + CSAF export  
9. Replay default, caps, hash chain, `check-secrets.sh`  
10. Roadmap (BUILD_SPEC §18)

---

## Developer checks (not on stage)

| Command | Notes |
|---|---|
| `npm run typecheck && npm run lint && npm test` | No LLM; count **TBD** on final `main` |
| `npx tsx scripts/probe.ts --offline` | Tools + snapshots |
| `npx tsx scripts/smoke.ts` | 1 call/model; costs $ |
| `npx tsx scripts/run.ts --scenario log4shell --assert` | Live; gateway before/after; $2/run stop; golden **TBD** final |
| `npx tsx scripts/record-replay.ts <runId>` | Finished run + valid chain |
| `bash scripts/check-secrets.sh` | No key in repo |

No `run.ts --record`; use `record-replay.ts` only.

---

## §19 definition of done (snapshot)

| Item | Status |
|---|---|
| `typecheck` + `lint` + `test` on `main` | **TBD** final green |
| Replay A/B on production URL | **TBD** (player built; JSON files TBD) |
| One live run on production | **TBD** |
| README + docs | This pass |
| `/about` | Implemented; URL **TBD** |
| Spend under $15 at freeze | **TBD** |
| Phase 5 motion/3D | Not started |