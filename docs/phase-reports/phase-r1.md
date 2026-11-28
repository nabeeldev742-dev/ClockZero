# Phase R1 — GitHub repo intake modules

**Date:** 29 Nov 2026  
**Scope:** `lib/tools/repo/`, `tests/tools/repo/`, `tests/fixtures/repo/`, `.env.example` (optional `GITHUB_TOKEN`)

## What was built

Offline pipeline to turn a public GitHub URL into structured files, direct dependencies, transitive components (via deps.dev), and a default portfolio:

1. **github** — Parse URLs, load repo metadata, resolve refs to SHAs, download tarballs, optional dependency-graph SBOM. Injectable `fetch`, 15s timeout, one retry, Zod on JSON, typed `GithubRepoError` codes.
2. **tar** — `gunzipSync` plus a minimal ustar/GNU reader (long names, skip pax), strip top-level folder, caps and skip reasons.
3. **filter** — Extension allow-list and excluded directory segments for extracted paths.
4. **manifests** — `pom.xml`, Gradle/Kts, `package-lock.json`, `package.json` (no lock), `requirements*.txt`, `go.mod`; Spring Boot version inference for `org.springframework.boot:*` without a version.
5. **depsdev** — Resolve up to 40 direct deps (8 parallel), `IntelCache` key `depsdev:<system>:<name>@<version>`, `via` chains from fixture-shaped API responses.
6. **purl** — Maven, npm (scoped), PyPI, Go Package URLs.
7. **portfolio** — Optional root `clockzero.json` or synthetic single release `{repo}@{sha7}`.
8. **intake** — `intakeRepo({ url, ref? })` orchestrates the full flow and merges manifest, deps.dev, and SBOM components by purl.

## Tests (no network)

| Test file | Covers |
|---|---|
| `tar.test.ts` | Fixture tarball: strip prefix, text files, binary/PNG skip, caps |
| `manifests.test.ts` | Inline parsers + fixture `build.gradle` (log4j2 starter line 19, Spring Boot rule) |
| `depsdev.test.ts` | Fixture JSON → `log4j-core@2.14.1` with `via` through log4j2 starter |
| `purl.test.ts` | Encoding cases |
| `github.test.ts` | `parseRepoUrl` validation |
| `intake.test.ts` | End-to-end with injected fetch + fixtures |

Recorded fixtures under `tests/fixtures/repo/` only.

## Verified

```text
npm run typecheck && npm run lint && npm test && npm run build
```

133 tests green (including 16 new repo intake tests). No engine, agent, API, or UI changes.

## Open for R2

Wire intake into `POST /api/runs`, persistence (`repo_files`), `SnapshotCodeSource`, and repo-shaped scenarios per `docs/CURSOR_REPO_PLAN.md` Session R2.