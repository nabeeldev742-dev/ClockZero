import type { EvidenceRow } from "@/lib/engine/types";

const base = (id: string, kind: string, releaseId?: string): EvidenceRow => ({
  id,
  kind,
  subject: releaseId ? { releaseId, cve: "CVE-2021-44228" } : { cve: "CVE-2021-44228" },
  source: { name: "fixture", retrievedAt: "2026-11-28T00:00:00.000Z" },
  excerpt: `Fixture ${kind} excerpt for ${id}`,
  reliability: kind === "KEV" ? "A" : "B",
  simulated: false,
  fallbackUsed: false,
});

export function log4shellEvidence(): EvidenceRow[] {
  return [
    base("EV-KEV-1", "KEV"),
    base("EV-SBOM-G31", "SBOM", "nw-gateway@3.1"),
    base("EV-SBOM-G32", "SBOM", "nw-gateway@3.2"),
    base("EV-SBOM-ST14", "SBOM", "nw-servicetool@1.4"),
    base("EV-SBOM-ST15", "SBOM", "nw-servicetool@1.5"),
    base("EV-SBOM-P20", "SBOM", "nw-portal@2.0"),
    base("EV-SBOM-P21", "SBOM", "nw-portal@2.1"),
    base("EV-OSV-G31", "OSV", "nw-gateway@3.1"),
    base("EV-CODE-G31", "CODE", "nw-gateway@3.1"),
    base("EV-OSV-REM", "OSV", "nw-gateway@3.1"),
    {
      ...base("EV-INC-7", "INCIDENT", "nw-gateway@3.1"),
      simulated: true,
      excerpt: "SIMULATED INC-0007 incident",
    },
  ];
}

export function noFalseAlarmEvidence(): EvidenceRow[] {
  return [
    base("EV-SBOM-P20", "SBOM", "nw-portal@2.0"),
    base("EV-OSV-P20", "OSV", "nw-portal@2.0"),
    ...["nw-gateway@3.1", "nw-gateway@3.2", "nw-servicetool@1.4", "nw-servicetool@1.5", "nw-portal@2.1"].map(
      (r, i) => base(`EV-SBOM-X${i}`, "SBOM", r),
    ),
  ];
}