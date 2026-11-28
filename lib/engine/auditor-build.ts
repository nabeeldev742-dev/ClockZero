import type { ClaimRow, EvidenceRow, ReportRow } from "./types";
import type { AuditorInput } from "@/lib/agents/inputs";

function formatEvidence(ev: EvidenceRow): string {
  const loc = ev.location as { file?: string; lines?: [number, number] } | undefined;
  const locTxt =
    loc?.file && loc.lines
      ? ` @ ${loc.file}:${loc.lines[0]}-${loc.lines[1]}`
      : "";
  const sim = ev.simulated ? " [SIMULATED]" : "";
  return `[${ev.id}] kind=${ev.kind} ${ev.source?.name ?? "source"}${locTxt}${sim}\n${ev.excerpt}`;
}

export function claimAuditText(c: ClaimRow): string {
  const parts = [
    `type=${c.type}`,
    c.releaseId ? `releaseId=${c.releaseId}` : "CVE-level",
    `statement=${c.statement}`,
  ];
  if (c.vex) parts.push(`vex=${c.vex}`);
  if (c.justification) parts.push(`justification=${c.justification}`);
  parts.push(`evidenceIds=${c.evidenceIds.join(",")}`);
  return parts.join(" | ");
}

export function buildAuditorForClaims(
  claims: ClaimRow[],
  evidence: EvidenceRow[],
): AuditorInput {
  const evById = new Map(evidence.map((e) => [e.id, e]));
  const cited = new Set<string>();
  for (const c of claims) {
    for (const id of c.evidenceIds) cited.add(id);
  }
  const excerpts = [...cited]
    .map((id) => evById.get(id))
    .filter((e): e is EvidenceRow => Boolean(e))
    .map(formatEvidence)
    .join("\n---\n");

  return {
    scope: "claims",
    items: claims.map((c) => ({ id: c.id, text: claimAuditText(c) })),
    evidenceExcerpts: excerpts || "(no evidence excerpts)",
  };
}

export function buildAuditorForReports(
  reports: ReportRow[],
  claims: ClaimRow[],
  evidence: EvidenceRow[],
): AuditorInput {
  const items = reports.flatMap((r) => r.sentences);
  const evById = new Map(evidence.map((e) => [e.id, e]));
  const cited = new Set<string>();
  for (const s of items) {
    for (const cid of s.claimIds) {
      const cl = claims.find((x) => x.id === cid);
      if (cl) for (const eid of cl.evidenceIds) cited.add(eid);
    }
  }
  const excerpts = [...cited]
    .map((id) => evById.get(id))
    .filter((e): e is EvidenceRow => Boolean(e))
    .map(formatEvidence)
    .join("\n---\n");

  return {
    scope: "report_sentences",
    items: items.map((s) => ({
      id: s.id,
      text: `${s.text} (claimIds: ${s.claimIds.join(",")})`,
    })),
    evidenceExcerpts: excerpts,
  };
}

export function assertReportSentenceGuards(
  reports: ReportRow[],
  claims: ClaimRow[],
): string[] {
  const violations: string[] = [];
  const accepted = new Set(
    claims.filter((c) => c.status === "accepted").map((c) => c.id),
  );
  for (const report of reports) {
    for (const s of report.sentences) {
      for (const cid of s.claimIds) {
        if (!accepted.has(cid)) {
          violations.push(
            `Sentence ${s.id} cites non-accepted or unknown claim ${cid}`,
          );
        }
      }
    }
  }
  return violations;
}