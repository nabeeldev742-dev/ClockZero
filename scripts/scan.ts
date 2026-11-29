/** FREE: which actively exploited (KEV) CVEs does a repo carry? No LLM.  npx tsx scripts/scan.ts <url> [...] */
import { config } from "dotenv";

config({ path: ".env.local" });

import { scanRepo } from "../lib/engine/repo-scan";

async function main() {
  for (const url of process.argv.slice(2)) {
    const t = Date.now();
    try {
      const r = await scanRepo(url);
      console.log(`\n=== ${r.owner}/${r.repo}@${r.sha.slice(0, 7)} · ${r.components} components · ${r.otherKnownCves} other CVEs · ${r.resolutionGaps} gaps · ${Math.round((Date.now() - t) / 1000)} s`);
      for (const f of r.exploited)
        console.log(`  KEV ${f.cve} (added ${f.kevDateAdded}) ${f.packages.map((p) => `${p.purl}${p.file ? ` @${p.file}:${p.line}` : ""}`).join(", ")}`);
      if (r.exploited.length === 0) console.log("  no actively exploited CVEs");
    } catch (err) {
      console.log(`\n=== ${url}\n  ERROR ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  process.exit(0);
}

void main();
