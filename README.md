# ClockZero

**Every second counts. Every claim needs proof.**

ClockZero is an AI incident desk for the **EU Cyber Resilience Act (CRA)**. When a vulnerability in a product is
actively exploited, six AI agents find out **which product releases are really affected**, **prove it with
evidence**, and **draft the reports** the law requires — and a person approves before anything is sent.

| | |
|---|---|
| **Live app** | https://clock-zero.vercel.app |
| **Presentation** | [`docs/presentation/ClockZero-AgentAThon-2026.pdf`](docs/presentation/ClockZero-AgentAThon-2026.pdf) · [PowerPoint](docs/presentation/ClockZero-AgentAThon-2026.pptx) |
| **Demo video** | _link added at submission_ |
| **Built for** | SSI Agent-A-Thon 2026 |

---

## The problem

- **The law.** The EU Cyber Resilience Act ([Regulation (EU) 2024/2847](https://eur-lex.europa.eu/eli/reg/2024/2847/oj))
  applies to every company that sells software or connected devices in the EU. From **11 September 2026**, if hackers
  are actively using a weakness in your product, you must report it.
- **The deadlines.** A first warning within **24 hours**, a full report within **72 hours**, a final report within
  **14 days** after the fix. Fines go up to **€15M or 2.5% of worldwide yearly revenue**.
- **The hard part.** Scanners list hundreds of known issues. The law asks something harder: *is this release really
  affected, and can you prove it?* In our own tests, one small app had **178** known issues but only **8** were being
  exploited; a product shipped a vulnerable library but its build removed the risky class; a "fixed" commit was fixed
  in one build file and still vulnerable in the other. Today experts check this by hand, while the clock runs.

## What ClockZero does

1. **Scan a repo — free, no AI, seconds.** Paste a public GitHub link (or pick a suggested repo). ClockZero reads the
   build files, resolves every dependency version (including indirect ones), and checks them against
   [OSV](https://osv.dev) and CISA's list of actively exploited vulnerabilities. You see each exploited CVE with the
   exact `file:line`. No CVE needs to be typed in.
2. **Investigate — six agents.** Pick a vulnerability and click *Investigate*. The agents gather facts, read the
   actual code path, double-check each other, and every claim must cite evidence a tool returned.
3. **Approve — reports ready to send.** Code applies the CRA rules and deadlines. You get the 24 h early warning, the
   72 h notification, a customer advisory, a **CSAF 2.0 VEX** file, an **evidence pack**, and an **ENISA form** view
   with every field ready to paste into ENISA's Single Reporting Platform. A person approves and submits.

## Try it (for judges)

| What | Where | Cost |
|---|---|---|
| **Watch a full investigation** (recorded drill: fictional manufacturer, 6 releases, a customer incident mid-run) | Landing → *Watch a recorded drill*, or `/replay/log4shell` | Free |
| **"No false alarm" drill** (a vulnerability nobody exploits starts no clock) | `/replay/no-false-alarm` | Free |
| **Scan a real repo** | Landing → *Scan a GitHub repo* → pick a suggested repo → *Scan repository* | Free |
| **Run a live investigation** | After a scan → pick a CVE → *Investigate with 6 agents* (~5 min) | ~$0.30 of AI |

Tips: on the investigation page, **click any agent** to see what it checked and concluded; on the reports page,
**click any sentence** to see its proof, and open the **ENISA form** tab.

Suggested repos (verified): Log4Shell app (Gradle), React2Shell in a Next.js 16 app, Struts 2 (Maven), Node.js
systeminformation, Spring PetClinic.

## The six agents

| Agent | Job |
|---|---|
| **Coordinator** | Plans the investigation; re-plans when the Auditor sends work back |
| **Intel** | Gathers facts: bills of materials, OSV, CISA KEV, EUVD, EPSS, fleet, incidents |
| **Investigator** | Reads the source and build files: does attacker input reach the vulnerable code? |
| **Verifier** | Re-checks the verdict independently and confirms the fix |
| **Auditor** | Sees only claims and the evidence they cite — accepts, rejects, or asks for more |
| **Reporting** | Drafts the reports sentence by sentence, each sentence linked to verified claims |

Between them sits **deterministic code**: the CRA decision table (`lib/domain/decision.ts`) and the deadline clock.
The legal decision is never an AI opinion.

```mermaid
flowchart LR
  S[Scan repo<br/>free, no AI] --> C[Coordinator]
  C --> I[Intel]
  I --> X[Investigator]
  X --> V[Verifier]
  V --> R[Reporting]
  R --> H[Human approves]
  AU{Auditor} -. checks every claim .- I
  AU -. checks every claim .- X
  AU -. checks every report sentence .- R
  AU -- sent back --> C
  D[[CRA decision table<br/>in code]] --> R
```

## Why you can trust it

- **Evidence levels E1–E4:** component present → actively exploited → code path reachable → incident in your product.
- **Claims must cite tool evidence** — never model memory. The Auditor rejects anything not proven.
- **Never guesses:** if a dependency version can't be resolved, ClockZero says *"absence not proven"*.
- **Tamper-evident:** every event is hash-chained; the evidence pack lets anyone verify the history.
- **A person signs off** before anything is sent.

## Tested on real code

| Repository | Vulnerability | Result | AI cost |
|---|---|---|---|
| Log4Shell vulnerable app (Gradle) | CVE-2021-44228 | Affected → reportable | $0.31 |
| Next.js 16 app | CVE-2025-55182 (React2Shell) | Affected → reportable | $0.22 |
| Struts 2 app (Maven) | CVE-2017-5638 | Affected → reportable | $0.30 |
| Spring PetClinic | Log4Shell | Not present → no false alarm | $0.03 |
| Spring PetClinic "fixed" commit | Spring4Shell | Maven fixed, Gradle still vulnerable | $0.56 |

Every run ended at *awaiting human approval* with a verified hash chain. Details: [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Works with

- Public GitHub repositories (up to 60 MB)
- Maven, Gradle, npm (lockfile v1–v3), Python (`requirements*.txt`), Go (`go.mod`)
- **Private repositories — coming soon** (read-only access through a GitHub App)

## Built to run

- **Stack:** Next.js 16 on Vercel · Neon Postgres · Vercel AI SDK with Claude models · Zod at every boundary
- **184 automated tests**, no AI calls in tests · TypeScript strict
- **Cost control:** free scan and drills; ~$0.30 per live investigation; a 24-hour result cache; per-visitor daily
  limit, per-run cap and a total budget cap
- **One agent step per request**, with a run lock, so it fits serverless time limits

## Run locally

1. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL`, `LITELLM_BASE_URL`, `LITELLM_API_KEY`
   (optional: `GITHUB_TOKEN`, `LIVE_MODE=on`, the spend caps).
2. `npm install`
3. `npm run db:migrate && npm run db:seed`
4. `npm run dev` → http://localhost:3000

Checks: `npm run typecheck && npm run lint && npm test`.
Useful scripts (no AI): `npx tsx scripts/scan.ts <github-url>` (free exploited-CVE scan),
`npx tsx scripts/intake-check.ts <github-url> <CVE>`. Live run (costs money): `npx tsx scripts/run.ts --repo <url> --cve <CVE>`.

## Repository map

| Path | What's inside |
|---|---|
| `lib/domain/` | Pure rules: CRA decision table, deadlines, VEX, guards, hash chain, CSAF |
| `lib/agents/` | The six agents (prompts, schemas, tool loops) |
| `lib/engine/` | Step engine, repo scan, run creation, exports |
| `lib/tools/` | OSV, CISA KEV, EUVD, EPSS, repo intake (GitHub, manifests, deps.dev), code reading |
| `app/`, `components/` | The web app |
| `data/` | Fictional demo company, recorded drills |
| `docs/` | Specification, progress log, presentation, design mockups |

## Roadmap

Private repositories (GitHub App) · automatic 14-day final report · SBOM upload · continuous watch of the CISA list.

---

Nordwerk Heizsysteme GmbH, its fleet and incidents are **fictional** and labelled SIMULATED. Vulnerability data
(OSV, CISA KEV, EPSS) is live and public. Reports are drafts, not legal advice.
