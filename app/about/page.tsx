import Link from "next/link";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Link href="/" className="text-sm text-blue-700 underline">
        ← Home
      </Link>
      <h1 className="mt-4 text-3xl font-bold">About ClockZero</h1>

      <section className="mt-8 space-y-4 text-neutral-800 dark:text-neutral-200">
        <h2 className="text-xl font-semibold">Problem</h2>
        <p>
          Under the EU Cyber Resilience Act, manufacturers must show which product
          releases are affected when a vulnerability is actively exploited, file
          time-bound reports, and cite evidence — not model confidence.
        </p>

        <h2 className="text-xl font-semibold">Agent flow</h2>
        <pre className="overflow-x-auto rounded border bg-neutral-50 p-4 text-xs dark:bg-neutral-900">
{`Coordinator → Intel → Auditor → Engine VEX → Investigator → Auditor
→ Verifier → Auditor → Reporting → Auditor → Awaiting approval`}
        </pre>

        <h2 className="text-xl font-semibold">Evidence levels</h2>
        <ul className="list-disc pl-6">
          <li>E1 — vulnerable component in the SBOM (per release)</li>
          <li>E2 — known exploitation (CVE-level; KEV)</li>
          <li>E3 — code path exposure (per release)</li>
          <li>E4 — product exploitation (incident; simulated in demo)</li>
        </ul>

        <h2 className="text-xl font-semibold">Audit loop</h2>
        <p>
          Guards run before the Auditor. The Auditor sees only claim text and cited
          evidence excerpts — never other agents&apos; reasoning. Rejections trigger
          re-plans with targeted steps.
        </p>

        <h2 className="text-xl font-semibold">Safety &amp; budget</h2>
        <ul className="list-disc pl-6">
          <li>LIVE_MODE kill switch</li>
          <li>Per-IP daily caps and global spend cap</li>
          <li>Hash-chained event log for tamper evidence</li>
          <li>SIMULATED fleet and incidents clearly labelled</li>
        </ul>

        <h2 className="text-xl font-semibold">Roadmap</h2>
        <p>
          Phase 4b adds recorded replays. Phase 5 (stretch) adds motion and an optional
          3D view over the same timeline.
        </p>

        <h2 className="text-xl font-semibold">Sources</h2>
        <ul className="list-disc pl-6">
          <li>
            <a
              className="text-blue-700 underline"
              href="https://digital-strategy.ec.europa.eu/en/policies/cra-reporting"
            >
              EU CRA reporting timeline
            </a>
          </li>
          <li>
            <a
              className="text-blue-700 underline"
              href="https://cra-guide.github.io/docs/penalties/"
            >
              CRA penalties (Art. 64 guide)
            </a>
          </li>
          <li>
            <a
              className="text-blue-700 underline"
              href="https://www.pwc.de/de/pressemitteilungen/2026/nur-3-prozent-der-deutschen-industrieunternehmen-sind-vollstaendig-auf-eu-cyber-resilience-act-vorbereitet.html"
            >
              PwC Product Security Survey 2026 (3% CRA-ready)
            </a>
          </li>
        </ul>
      </section>
    </main>
  );
}