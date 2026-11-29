import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";

import { getDb } from "../lib/infra/db/client";
import {
  components,
  fleet,
  orgs,
  products,
  releases,
} from "../lib/infra/db/schema";

config({ path: ".env.local" });

type PortfolioFile = {
  org: { id: string; name: string; kind: string };
  products: {
    id: string;
    name: string;
    type: string;
    euMarkets: string[];
  }[];
  releases: {
    id: string;
    productId: string;
    version: string;
    releasedAt: string;
    supportUntil: string;
  }[];
};

type FleetFile = {
  orgId: string;
  releases: {
    releaseId: string;
    unitType: string;
    byCountry: Record<string, number>;
    total: number;
  }[];
};

type CdxComponent = {
  type: string;
  group?: string;
  name: string;
  version: string;
  purl: string;
};

type CdxBom = {
  components: CdxComponent[];
};

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function sbomPathForRelease(releaseId: string): string {
  const file = `${releaseId.replace("@", "-")}.cdx.json`;
  return join(process.cwd(), "data", "sbom", file);
}

function ecosystemFromPurl(purl: string): string {
  if (purl.startsWith("pkg:maven/")) return "maven";
  if (purl.startsWith("pkg:npm/")) return "npm";
  return "unknown";
}

async function main() {
  const root = process.cwd();
  const portfolio = readJson<PortfolioFile>(
    join(root, "data", "portfolio.json"),
  );
  const fleetData = readJson<FleetFile>(join(root, "data", "fleet.json"));

  const db = getDb();

  await db
    .insert(orgs)
    .values({
      id: portfolio.org.id,
      name: portfolio.org.name,
      kind: portfolio.org.kind,
    })
    .onConflictDoNothing();

  for (const p of portfolio.products) {
    await db
      .insert(products)
      .values({
        id: p.id,
        orgId: portfolio.org.id,
        name: p.name,
        type: p.type,
        euMarkets: p.euMarkets,
      })
      .onConflictDoNothing();
  }

  for (const r of portfolio.releases) {
    await db
      .insert(releases)
      .values({
        id: r.id,
        orgId: portfolio.org.id,
        productId: r.productId,
        version: r.version,
        releasedAt: r.releasedAt,
        supportUntil: r.supportUntil,
      })
      .onConflictDoNothing();
  }

  let componentCount = 0;
  for (const r of portfolio.releases) {
    const bom = readJson<CdxBom>(sbomPathForRelease(r.id));
    for (const c of bom.components) {
      if (c.type !== "library") continue;
      const eco = ecosystemFromPurl(c.purl);
      await db
        .insert(components)
        .values({
          orgId: portfolio.org.id,
          releaseId: r.id,
          purl: c.purl,
          name: c.name,
          version: c.version,
          ecosystem: eco,
        })
        .onConflictDoNothing({
          target: [components.orgId, components.releaseId, components.purl],
        });
      componentCount += 1;
    }
  }

  let fleetRows = 0;
  for (const entry of fleetData.releases) {
    for (const [country, units] of Object.entries(entry.byCountry)) {
      await db
        .insert(fleet)
        .values({
          orgId: portfolio.org.id,
          releaseId: entry.releaseId,
          country,
          units,
          unitType: entry.unitType,
        })
        .onConflictDoNothing({
          target: [fleet.orgId, fleet.releaseId, fleet.country],
        });
      fleetRows += 1;
    }
  }

  const counts = await db.execute(sql`
    select
      (select count(*)::int from products) as products,
      (select count(*)::int from releases) as releases,
      (select count(*)::int from components) as components,
      (select count(*)::int from fleet) as fleet
  `);

  const row = counts.rows[0] as {
    products: number;
    releases: number;
    components: number;
    fleet: number;
  };

  console.log(
    `Seed complete: products=${row.products} releases=${row.releases} components=${row.components} fleet=${row.fleet}`,
  );
  console.log(
    `(this run inserted up to ${componentCount} component rows, ${fleetRows} fleet rows)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});