# Investigate a public GitHub repository — implementation plan

**Goal:** a judge pastes a public GitHub URL and a CVE id; ClockZero investigates that real code with the same
agents, Auditor, decision table and reports as the demo scenarios. No scraping, no new paid services.

Every external call below was verified live on 29 Nov 2026 against `christophetd/log4shell-vulnerable-app`
(a public app deliberately vulnerable to Log4Shell).

## Verified building blocks

| Need | Source | Verified result |
|---|---|---|
| Repo exists, public, size, default branch | `GET api.github.com/repos/{o}/{r}` | ✅ works without login (60 req/h per IP; 5,000 with a token) |
| Pin the exact code | `GET api.github.com/repos/{o}/{r}/commits/HEAD` → SHA | ✅ |
| Code snapshot | `GET api.github.com/repos/{o}/{r}/tarball/{sha}` | ✅ one request (245 KB here) |
| Transitive dependencies | `GET api.deps.dev/v3/systems/{maven,npm,pypi,go}/packages/{name}/versions/{v}:dependencies` | ✅ `spring-boot-starter-log4j2 2.6.1 → log4j-core 2.14.1` |
| GitHub's SBOM | `GET api.github.com/repos/{o}/{r}/dependency-graph/sbom` | ⚠️ empty for Gradle → bonus source only |
| CVE → advisory | `GET api.osv.dev/v1/vulns/CVE-…` → `aliases` (GHSA id) | ✅ existing `osv.query` alias matching reused |

Key lesson from the check: the vulnerable library is often **not in the build file at all** (here it arrives via
a Spring starter). Reading manifests alone would miss it; resolving the dependency tree via deps.dev finds it.

## Pipeline (all steps before the agents cost $0)

1. **Validate input** — URL must match `https://github.com/<owner>/<repo>[/tree/<ref>]`; CVE must match
   `CVE-\d{4}-\d{4,}`. Repo must be public and not larger than 50 MB (`size` in KB from the API).
2. **Pin** — resolve the ref to a commit SHA. Everything after this is tied to `owner/repo@sha` (reproducible).
3. **Snapshot** — download the tarball once, gunzip with Node `zlib`, parse tar with a ~50-line reader (no new
   dependency). Keep only text files by extension allow-list (source, config, build, manifests); skip
   `node_modules/`, `vendor/`, `build/`, `dist/`, `.git/`, binaries. Caps: ≤ 1,500 files, ≤ 200 KB per file,
   ≤ 8 MB total. Store in a new table `repo_files(repo, sha, path, content)` — cached per SHA, so a second run on
   the same commit downloads nothing.
4. **Dependencies (SBOM)** —
   - Lockfiles first, when present (`package-lock.json`, `yarn.lock` later): exact resolved versions.
   - Otherwise parse direct dependencies: `pom.xml` (with `${properties}`), `build.gradle` / `.kts`
     (`group:artifact:version` strings), `package.json`, `requirements*.txt` (`==` pins), `go.mod`.
   - Resolve the full tree with deps.dev for each direct dependency (≤ 40 direct deps, 8 in parallel, cached).
     Record **how** each package arrived: `log4j-core 2.14.1 ← spring-boot-starter-log4j2 2.6.1 (build.gradle:19)`.
   - Merge GitHub's dependency-graph SBOM when it is non-empty.
   - Dependencies without a version we cannot resolve are listed as "unresolved" — shown, never guessed.
   - Output: one CycloneDX component list for the release → evidence kind `SBOM`, citing the manifest file and
     line plus the deps.dev URL.
5. **Alert** — OSV CVE record → aliases → affected package names (sets `vulnerablePackage`), summary text for the
   alert. KEV, EUVD and EPSS exactly as today.
6. **Agents** — the existing engine with a per-run scenario:
   - one release = `owner/repo@sha7`; no fleet data; no SIMULATED incident;
   - code tools read the stored snapshot through the same read-only path lock;
   - every CODE evidence carries a GitHub permalink `github.com/{o}/{r}/blob/{sha}/{path}#L{a}-L{b}`.

## Engine changes (Claude Code)

| Area | Change |
|---|---|
| DB | `runs.config jsonb` (per-run scenario); `repo_files` table; migration |
| Scenario | `getScenario(run)` reads `runs.config` for custom runs; demo scenarios unchanged |
| Data helpers | `sbomPurls`, `fleetLines`, `earlierReleasesOfProduct`, `releaseDate`, `portfolioSummary`, matrix release list → read from the scenario config instead of `data/` files |
| Code tools | `CodeSource` with two implementations: filesystem (`data/code`, demo) and snapshot (DB, custom); same caps and lock |
| SBOM / fleet tools | custom runs read the intake SBOM; fleet returns "no fleet data" (reports omit unit counts) |
| Intake | `lib/tools/repo-intake/` — `github.ts`, `tar.ts`, `manifests.ts`, `depsdev.ts`; runs as the engine's first step and emits `tool.called` / `tool.result` events so judges see it on the timeline |
| API | `POST /api/runs` accepts `{ mode: "live", repoUrl, cve }` (Zod-validated) |

Agents, Auditor, guards, decision table, clock, hash chain, CSAF: **unchanged**.

## Budget protection

| Guard | Effect |
|---|---|
| Intake is free | GitHub, deps.dev and OSV calls cost $0; cached per commit |
| **Early exit** | if no component matches the CVE (no E1), the run ends after Intel (cheap model): NOT_REPORTABLE with SBOM evidence. No Sonnet calls |
| **Result cache** | same repo + commit + CVE within 24 h → reuse the finished run (shown as a replay) instead of spending again |
| **Per-run cap** | engine pauses a run whose spend passes $1 (today only the dev script has this) |
| Existing caps | `LIVE_MODE` switch, 3 live runs per IP per day, 40 per day, `SPEND_CAP_USD` on the real gateway meter |
| Size caps | repo ≤ 50 MB, ≤ 1,500 files, ≤ 40 direct deps, Investigator ≤ 8 tool steps |

Expected cost per custom run: $0.05–0.15 when not affected (early exit), $0.30–0.80 when affected.

## Safety

- Public repos only (hackathon rule). Private repos = roadmap: a read-only GitHub App installed by the client.
- Repo content is untrusted: wrapped in `<data>`, read-only tools, never executed or built (CLAUDE.md rule 3).
- Optional `GITHUB_TOKEN` env (fine-grained, **public repositories read-only**, no account access) lifts the
  GitHub limit from 60 to 5,000 requests per hour; without it the app still works at low volume.

## Testing

| Level | What | Cost |
|---|---|---|
| Unit | tar reader, each manifest parser, deps.dev mapping, URL/CVE validation, snapshot path lock | $0 |
| Integration | recorded snapshot + deps.dev + LLM fixtures for the demo repo through the engine | $0 |
| Live 1 | `christophetd/log4shell-vulnerable-app` + CVE-2021-44228 → affected, REPORTABLE, quoted logging line | ~$0.60 |
| Live 2 | a public repo without Log4j + CVE-2021-44228 → early exit, NOT_REPORTABLE | ~$0.05 |
| Live 3 | a public Express app + CVE-2024-29041 (not in KEV) → NOT_REPORTABLE | ~$0.10 |

## Work split and order

1. Claude Code: intake modules + unit tests (free) → engine/scenario refactor (demo scenarios must still pass
   their existing tests) → API → integration test → 3 live runs.
2. Cursor (after step 1): landing form "Investigate a public GitHub repo" (URL, CVE, two example buttons), intake
   progress on the timeline, permalink buttons in the evidence drawer, single-release matrix, "no fleet data" state.
3. Re-run both demo scenarios once to prove nothing regressed (~$0.80).

## Known limits (stated honestly in the UI and docs)

- Ecosystems: Maven, Gradle (literal versions), npm, PyPI pins, Go. Others listed as unsupported.
- Versions managed by BOMs or variables we cannot resolve are shown as "unresolved".
- Very large repos are rejected with a clear message rather than investigated badly.
