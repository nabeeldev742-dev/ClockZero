import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { MemoryIntelCache } from "@/lib/infra/cache";
import { createToolDeps } from "@/lib/tools/deps";
import { epssScore } from "@/lib/tools/epss";
import { euvdLookup } from "@/lib/tools/euvd";
import { kevLookup } from "@/lib/tools/kev";
import { osvQuery, osvVuln } from "@/lib/tools/osv";
import { sbomComponents } from "@/lib/tools/sbom";
import { createMemoryEvidenceSink } from "@/lib/tools/memory-sink";

config({ path: ".env.local" });

const SCENARIOS = {
  log4shell: "CVE-2021-44228",
  "no-false-alarm": "CVE-2024-29041",
} as const;

type Portfolio = {
  releases: { id: string }[];
};

function cveMatched(
  vuln: { id: string; aliases: string[] },
  cve: string,
): boolean {
  if (vuln.id === cve) return true;
  return vuln.aliases.includes(cve);
}

async function main() {
  const offline = process.argv.includes("--offline");
  const scenarioArg = process.argv[2];
  const scenarioKey =
    scenarioArg === "no-false-alarm" ? "no-false-alarm" : "log4shell";
  const cve = SCENARIOS[scenarioKey];

  const portfolio = JSON.parse(
    readFileSync(join(process.cwd(), "data", "portfolio.json"), "utf8"),
  ) as Portfolio;

  const deps = createToolDeps({
    cache: new MemoryIntelCache(),
    sink: createMemoryEvidenceSink(),
    offline,
  });

  const kev = await kevLookup(deps, cve);
  const euvd = await euvdLookup(deps, cve);
  const epss = await epssScore(deps, cve);

  console.log(`Scenario: ${scenarioKey} (${cve})${offline ? " [offline]" : ""}`);
  console.log(
    `KEV: ${kev.ok ? kev.data.listed : kev.message} | EUVD: ${euvd.ok ? euvd.data : euvd.error} | EPSS: ${epss.ok ? epss.data.epss : "n/a"}`,
  );
  console.log("");

  for (const release of portfolio.releases) {
    const sbom = await sbomComponents(deps, release.id, cve);
  const components =
    sbom.ok ? sbom.data.map((c) => `${c.name}@${c.version}`).join(", ") : sbom.message;

    let match = "no";
    let matchDetail = "";

    if (sbom.ok && sbom.data.length > 0) {
      const purls = sbom.data.map((c) => c.purl);
      const batch = await osvQuery(deps, purls, cve);
      if (batch.ok) {
        const ids = [...new Set(batch.data.flatMap((r) => r.vulnIds))];
        for (const id of ids) {
          const v = await osvVuln(deps, id, cve);
          if (!v.ok) continue;
          if (cveMatched(v.data, cve)) {
            match = "yes";
            matchDetail = `${id} (+aliases)`;
            break;
          }
        }
        if (match === "no" && ids.length > 0) {
          matchDetail = `ids: ${ids.join(",")}`;
        }
      }
    }

    console.log(`${release.id}`);
    console.log(`  components: ${components}`);
    console.log(`  osv alert match: ${match} ${matchDetail}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});