import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";

import { components, releases } from "@/lib/infra/db/schema";

import type { ToolDeps } from "./deps";
import type { ToolResult } from "./types";

type CdxBom = {
  components: {
    type: string;
    name: string;
    version: string;
    purl: string;
  }[];
};

function sbomFilePath(releaseId: string): string {
  return join(
    process.cwd(),
    "data",
    "sbom",
    `${releaseId.replace("@", "-")}.cdx.json`,
  );
}

function ecosystemFromPurl(purl: string): string {
  if (purl.startsWith("pkg:maven/")) return "maven";
  if (purl.startsWith("pkg:npm/")) return "npm";
  return "unknown";
}

async function sbomFromFile(
  releaseId: string,
  productId: string,
  cve: string,
  deps: ToolDeps,
): Promise<ToolResult<SbomComponent[]>> {
  const raw = readFileSync(sbomFilePath(releaseId), "utf8");
  const bom = JSON.parse(raw) as CdxBom;
  const data = bom.components
    .filter((c) => c.type === "library")
    .map((c) => ({
      purl: c.purl,
      name: c.name,
      version: c.version,
      ecosystem: ecosystemFromPurl(c.purl),
    }));
  const evidenceId = deps.sink.add({
    kind: "SBOM",
    subject: { productId, releaseId, cve },
    source: {
      name: "CycloneDX file (offline)",
      retrievedAt: new Date().toISOString(),
    },
    excerpt: data.map((c) => c.purl).join("\n"),
    reliability: "B",
    simulated: false,
    fallbackUsed: true,
  });
  return {
    ok: true,
    data,
    evidenceIds: [evidenceId],
    fallbackUsed: true,
  };
}

export type SbomComponent = {
  purl: string;
  name: string;
  version: string;
  ecosystem: string;
};

export async function sbomComponents(
  deps: ToolDeps,
  releaseId: string,
  cve: string,
): Promise<ToolResult<SbomComponent[]>> {
  if (deps.offline) {
    const productId = releaseId.split("@")[0] ?? releaseId;
    return sbomFromFile(releaseId, productId, cve, deps);
  }

  const rel = await deps.db
    .select()
    .from(releases)
    .where(eq(releases.id, releaseId))
    .limit(1);
  const release = rel[0];
  if (!release) {
    return { ok: false, error: "not_found", message: "Release not found" };
  }

  const rows = await deps.db
    .select()
    .from(components)
    .where(eq(components.releaseId, releaseId));

  const data = rows.map((r) => ({
    purl: r.purl,
    name: r.name,
    version: r.version,
    ecosystem: r.ecosystem,
  }));

  const excerpt = data.map((c) => `${c.purl}`).join("\n");
  const evidenceId = deps.sink.add({
    kind: "SBOM",
    subject: {
      productId: release.productId,
      releaseId,
      cve,
    },
    source: {
      name: "ClockZero seed (CycloneDX)",
      retrievedAt: new Date().toISOString(),
    },
    excerpt,
    reliability: "B",
    simulated: false,
  });

  return { ok: true, data, evidenceIds: [evidenceId] };
}