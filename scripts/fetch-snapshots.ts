/**
 * One-shot fetch of real API responses into data/snapshots (Phase 2).
 * Does not print secrets.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const OUT = join(process.cwd(), "data", "snapshots");

const PURLS_LOG4SHELL = [
  "pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1",
  "pkg:maven/org.apache.logging.log4j/log4j-core@2.17.1",
  "pkg:maven/org.apache.logging.log4j/log4j-api@2.14.1",
  "pkg:maven/org.apache.logging.log4j/log4j-api@2.17.1",
  "pkg:maven/ch.qos.logback/logback-classic@1.5.18",
  "pkg:npm/express@4.17.1",
  "pkg:npm/express@4.21.2",
];

const PURLS_ALL = [
  ...PURLS_LOG4SHELL,
  "pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.15.2",
  "pkg:maven/org.slf4j/slf4j-api@2.0.17",
  "pkg:npm/jsonwebtoken@9.0.2",
];

async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

async function osvBatch(purls: string[]): Promise<unknown> {
  return fetchJson("https://api.osv.dev/v1/querybatch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      queries: purls.map((purl) => ({ package: { purl } })),
    }),
  });
}

async function main() {
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

  const kevRaw = (await fetchJson(
    "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json",
  )) as {
    catalogVersion?: string;
    dateReleased?: string;
    count?: number;
    title?: string;
    vulnerabilities: { cveID: string; dateAdded?: string; knownRansomwareCampaignUse?: string }[];
  };

  const kevTrimmed = {
    _trimmed: true as const,
    catalogVersion: kevRaw.catalogVersion,
    dateReleased: kevRaw.dateReleased,
    count: kevRaw.count,
    title: kevRaw.title,
    vulnerabilities: kevRaw.vulnerabilities.filter(
      (v) => v.cveID === "CVE-2021-44228",
    ),
  };
  writeFileSync(join(OUT, "kev.json"), JSON.stringify(kevTrimmed, null, 2));

  writeFileSync(
    join(OUT, "osv-querybatch-log4shell.json"),
    JSON.stringify(await osvBatch(PURLS_LOG4SHELL), null, 2),
  );
  writeFileSync(
    join(OUT, "osv-querybatch-no-false-alarm.json"),
    JSON.stringify(
      await osvBatch([
        "pkg:npm/express@4.17.1",
        "pkg:npm/express@4.21.2",
      ]),
      null,
    ),
  );
  writeFileSync(
    join(OUT, "osv-querybatch-all.json"),
    JSON.stringify(await osvBatch(PURLS_ALL), null, 2),
  );

  const purlMap: Record<string, { vulnIds: string[] }> = {};
  for (const purl of PURLS_ALL) {
    const single = (await osvBatch([purl])) as {
      results: { vulns?: { id: string }[] }[];
    };
    const ids = single.results[0]?.vulns?.map((v) => v.id) ?? [];
    purlMap[purl] = { vulnIds: ids };
  }
  writeFileSync(join(OUT, "osv-purl-map.json"), JSON.stringify(purlMap, null, 2));

  const vulnIdSet = new Set<string>([
    "GHSA-jfh8-c2jp-5v3q",
    "GHSA-rv95-896h-c2vc",
  ]);
  for (const batchName of [
    "osv-querybatch-log4shell.json",
    "osv-querybatch-no-false-alarm.json",
    "osv-querybatch-all.json",
  ]) {
    const batchPath = join(OUT, batchName);
    const batch = JSON.parse(readFileSync(batchPath, "utf8")) as {
      results?: { vulns?: { id: string }[] }[];
    };
    for (const row of batch.results ?? []) {
      for (const v of row.vulns ?? []) {
        vulnIdSet.add(v.id);
      }
    }
  }

  for (const id of vulnIdSet) {
    const vuln = await fetchJson(`https://api.osv.dev/v1/vulns/${id}`);
    writeFileSync(
      join(OUT, `osv-vuln-${id}.json`),
      JSON.stringify(vuln, null, 2),
    );
  }

  const EpssSchema = z.object({ data: z.array(z.object({})) });
  for (const cve of ["CVE-2021-44228", "CVE-2024-29041"]) {
    const epss = await fetchJson(
      `https://api.first.org/data/v1/epss?cve=${cve}`,
    );
    EpssSchema.parse(epss);
    writeFileSync(join(OUT, `epss-${cve}.json`), JSON.stringify(epss, null, 2));
  }

  console.log("Snapshots written to data/snapshots");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});