/**
 * FREE pre-flight for a repo + CVE (no LLM calls): runs the same intake the app uses, then asks OSV whether each
 * candidate component version is really affected. Use it to vet a repo before spending money on a live run.
 *   npx tsx scripts/intake-check.ts <github-url> <CVE> [<github-url> <CVE> ...]
 */
import { config } from "dotenv";

config({ path: ".env.local" });

import { fetchCveAlert } from "../lib/engine/repo-alert";
import { vulnMatchesCve } from "../lib/tools/osv";
import { intakeRepo } from "../lib/tools/repo/intake";

async function affectedIds(purls: string[]): Promise<string[][]> {
  if (purls.length === 0) return [];
  const res = await fetch("https://api.osv.dev/v1/querybatch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ queries: purls.map((purl) => ({ package: { purl } })) }),
  });
  if (!res.ok) throw new Error(`OSV querybatch HTTP ${res.status}`);
  const body = (await res.json()) as { results: { vulns?: { id: string }[] }[] };
  return body.results.map((r) => r.vulns?.map((v) => v.id) ?? []);
}

async function check(url: string, cve: string) {
  const started = Date.now();
  const cveRec = (await (await fetch(`https://api.osv.dev/v1/vulns/${cve}`)).json()) as { aliases?: string[] };
  const ids = new Set([cve, ...(cveRec.aliases ?? [])]);
  const alert = await fetchCveAlert(cve);
  const intake = await intakeRepo({ url });
  console.log(`\n=== ${intake.owner}/${intake.repo}@${intake.sha.slice(0, 7)} · ${cve}`);
  console.log(`  vulnerable packages (OSV): ${alert.vulnerablePackages.join(", ") || "NONE (cannot match!)"}`);
  for (const rel of intake.releases) {
    const cands = rel.components.filter((c) =>
      alert.vulnerablePackages.some((p) => c.purl.startsWith(`${p}@`)),
    );
    const hits = await affectedIds(cands.map((c) => c.purl));
    console.log(
      `  release ${rel.id}: ${rel.components.length} components, ${rel.unresolved.length} unresolved, ${rel.excludedDevOrTest.length} dev/test excluded`,
    );
    // SHOW=name1,name2 prints those components too (to see what a repo really resolves).
    for (const name of process.env.SHOW?.split(",") ?? [])
      for (const c of rel.components.filter((x) => x.name === name))
        console.log(`    · ${c.purl} (${c.source}${c.file ? ` ${c.file}:${c.line}` : ""})`);
    if (cands.length === 0)
      console.log(
        rel.resolutionGaps.length > 0
          ? `    -> NOT FOUND, BUT BOM INCOMPLETE (${rel.resolutionGaps.length} gaps) -> under_investigation`
          : "    -> NOT PRESENT (no component matches the advisory; BOM complete)",
      );
    // Same rule as the product's OSV tool (aliases, plus bundler advisories naming the CVE).
    const matches = async (id: string) =>
      ids.has(id) || vulnMatchesCve(await (await fetch(`https://api.osv.dev/v1/vulns/${id}`)).json(), cve);
    const vulnFlags = await Promise.all(
      hits.map(async (list) => (await Promise.all(list.map(matches))).some(Boolean)),
    );
    cands.forEach((c, i) => {
      const vuln = vulnFlags[i] ?? false;
      console.log(
        `    -> ${vuln ? "VULNERABLE" : "fixed version"} ${c.purl} (${c.source}${c.file ? ` ${c.file}:${c.line}` : ""}; via ${c.via.join(" > ")})`,
      );
    });
  }
  for (const w of intake.warnings.slice(0, 6)) console.log(`  warn: ${w}`);
  console.log(`  (${Math.round((Date.now() - started) / 1000)} s, ${intake.files.length} files kept)`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length < 2 || args.length % 2) throw new Error("usage: intake-check.ts <url> <CVE> [...]");
  for (let i = 0; i < args.length; i += 2) {
    try {
      await check(args[i]!, args[i + 1]!);
    } catch (err) {
      console.log(`\n=== ${args[i]} · ${args[i + 1]}\n  ERROR: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
