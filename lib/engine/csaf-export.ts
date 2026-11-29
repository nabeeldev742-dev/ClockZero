import portfolio from "@/data/portfolio.json";

import {
  buildCsafVex,
  type CsafReleaseEntry,
  type CsafRemediation,
  type CsafThreat,
} from "@/lib/domain/csaf";
import { getScenario } from "./scenario";
import type { ClaimRow, RunSnapshot } from "./types";

function demoProductName(productId: string): string {
  return (
    portfolio.products.find((p) => p.id === productId)?.name ?? productId
  );
}

function shortSha(sha: string): string {
  return sha.length > 7 ? sha.slice(0, 7) : sha;
}

function acceptedExposure(
  snapshot: RunSnapshot,
  releaseId: string,
): ClaimRow | undefined {
  return snapshot.claims.find(
    (c) =>
      c.releaseId === releaseId &&
      c.type === "EXPOSURE" &&
      c.status === "accepted",
  );
}

function releaseEntries(snapshot: RunSnapshot): CsafReleaseEntry[] {
  const scenario = getScenario(snapshot.run);
  const isRepo = scenario.kind === "repo" && scenario.repo;

  return scenario.releaseIds.map((releaseId) => {
    const meta = scenario.releases.find((r) => r.id === releaseId);
    const exposure = acceptedExposure(snapshot, releaseId);
    const vex = exposure?.vex ?? "under_investigation";

    if (isRepo && scenario.repo) {
      const productId = `${scenario.repo.owner}/${scenario.repo.repo}`;
      return {
        releaseId,
        productId,
        productName: productId,
        version: shortSha(scenario.repo.sha),
        vex,
        justification: exposure?.justification,
      };
    }

    const productId = meta?.productId ?? releaseId.split("@")[0] ?? releaseId;
    const productName = demoProductName(productId);
    const version = meta?.version ?? releaseId.split("@")[1] ?? "";

    return {
      releaseId,
      productId,
      productName,
      version,
      vex,
      justification: exposure?.justification,
    };
  });
}

function productVersionId(vendor: string, productId: string, version: string) {
  return `vendor:${vendor}/${productId}:${version}`;
}

function buildThreatsAndRemediations(
  snapshot: RunSnapshot,
  vendor: string,
  releases: CsafReleaseEntry[],
): { threats: CsafThreat[]; remediations: CsafRemediation[] } {
  const threats: CsafThreat[] = [];

  for (const rel of releases) {
    if (rel.vex !== "affected") continue;
    const exposure = acceptedExposure(snapshot, rel.releaseId);
    const pid = productVersionId(vendor, rel.productId, rel.version);
    const details = (exposure?.statement ?? "Affected release.").slice(0, 500);
    threats.push({
      category: "impact",
      details,
      product_ids: [pid],
    });
  }

  const kev = snapshot.evidence.find((e) => e.kind === "KEV");
  if (kev) {
    try {
      const body = JSON.parse(kev.excerpt) as {
        listed?: boolean;
        dateAdded?: string;
      };
      if (body.listed) {
        const date = body.dateAdded ? `dateAdded ${body.dateAdded}` : "";
        threats.push({
          category: "exploit_status",
          details: `Listed in CISA KEV${date ? ` (${date})` : ""}`,
        });
      }
    } catch {
      if (/listed/i.test(kev.excerpt)) {
        threats.push({
          category: "exploit_status",
          details: "Listed in CISA KEV",
        });
      }
    }
  }

  const remediations: CsafRemediation[] = [];
  const fixedByProduct = new Map<string, string>();

  for (const c of snapshot.claims) {
    if (
      c.status !== "accepted" ||
      c.type !== "REMEDIATION" ||
      !c.releaseId
    ) {
      continue;
    }
    const rel = releases.find((r) => r.releaseId === c.releaseId);
    if (!rel) continue;
    const pid = productVersionId(vendor, rel.productId, rel.version);
    fixedByProduct.set(pid, c.statement.slice(0, 500));
  }

  for (const [pid, details] of fixedByProduct) {
    remediations.push({
      category: "vendor_fix",
      details,
      product_ids: [pid],
    });
  }

  for (const rel of releases) {
    if (rel.vex !== "affected") continue;
    const pid = productVersionId(vendor, rel.productId, rel.version);
    if (fixedByProduct.has(pid)) continue;
    remediations.push({
      category: "none_available",
      details: "Fixed version not yet determined.",
      product_ids: [pid],
    });
  }

  return { threats, remediations };
}

function revisionDates(snapshot: RunSnapshot): {
  initial: string;
  current: string;
} {
  const initial =
    snapshot.run.createdAt ??
    snapshot.run.awarenessAt ??
    new Date(0).toISOString();
  let current = initial;
  for (const r of snapshot.reports) {
    if (r.approvedAt && r.approvedAt > current) current = r.approvedAt;
  }
  return { initial, current };
}

export function csafFromSnapshot(snapshot: RunSnapshot) {
  const scenario = getScenario(snapshot.run);
  const isRepo = scenario.kind === "repo" && scenario.repo;

  const publisherName = isRepo
    ? scenario.repo!.owner
    : "Nordwerk Heizsysteme GmbH (fictional)";
  const publisherNamespace = isRepo
    ? `https://github.com/${scenario.repo!.owner}`
    : "https://example.com/nordwerk";
  const vendor = isRepo ? scenario.repo!.owner : "nordwerk";

  const releases = releaseEntries(snapshot);
  const { threats, remediations } = buildThreatsAndRemediations(
    snapshot,
    vendor,
    releases,
  );
  const { initial, current } = revisionDates(snapshot);
  const trackingStatus = snapshot.reports.some((r) => r.status === "approved")
    ? "final"
    : "draft";

  return buildCsafVex({
    documentId: `clockzero-${snapshot.run.id}`,
    publisherName,
    publisherNamespace,
    vendor,
    cve: snapshot.run.cve,
    title: `VEX status for ${snapshot.run.cve}`,
    alertSummary: scenario.alertSummary,
    currentRevisionDate: current,
    initialRevisionDate: initial,
    trackingStatus,
    releases,
    threats,
    remediations,
  });
}