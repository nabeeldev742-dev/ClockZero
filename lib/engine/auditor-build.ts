import type { ClaimRow, EvidenceRow, ReportRow } from "./types";
import type { AuditorInput } from "@/lib/agents/inputs";

function formatEvidence(ev: EvidenceRow): string {
  const loc = ev.location as
    { file?: string; lines?: [number, number] } | undefined;
  const locTxt =
    loc?.file && loc.lines
      ? ` @ ${loc.file}:${loc.lines[0]}-${loc.lines[1]}`
      : "";
  const sim = ev.simulated ? " [SIMULATED]" : "";
  // Live run 28 Nov: without the subject the Auditor could not tell which release an SBOM excerpt belongs to.
  const subject = ev.subject as { releaseId?: string; cve?: string };
  const about = subject.releaseId
    ? ` release=${subject.releaseId}`
    : subject.cve
      ? ` cve=${subject.cve}`
      : "";
  return `[${ev.id}] kind=${ev.kind}${about} ${ev.source?.name ?? "source"}${locTxt}${sim}\n${ev.excerpt}`;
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
  /** Deterministic facts computed by code (decisions, deadlines, fleet), not by any agent. */
  engineFacts = "",
): AuditorInput {
  const items = reports.flatMap((r) => r.sentences);
  const evById = new Map(evidence.map((e) => [e.id, e]));
  const cited = new Set<string>();
  // Live run 29 Nov: claim/sentence TEXT named evidence (e.g. "EV-0008 shows packaging jar") that was not in the
  // claim's evidenceIds, so the Auditor answered "EV-0008 is not among the provided evidence" and re-planned 4×.
  // Show every evidence id the audited text mentions, plus counter-evidence.
  const mentioned = (text: string) => text.match(/\bEV-\d+\b/g) ?? [];
  for (const s of items) {
    for (const eid of mentioned(s.text)) cited.add(eid);
    for (const cid of s.claimIds) {
      const cl = claims.find((x) => x.id === cid);
      if (!cl) continue;
      for (const eid of [...cl.evidenceIds, ...cl.counterEvidenceIds, ...mentioned(cl.statement)]) cited.add(eid);
    }
  }
  const excerpts = [...cited]
    .map((id) => evById.get(id))
    .filter((e): e is EvidenceRow => Boolean(e))
    .map(formatEvidence)
    .join("\n---\n");
  // The accepted claims the sentences cite (already-audited facts, not any agent's reasoning).
  const citedClaims = [...new Set(items.flatMap((s) => s.claimIds))]
    .map((cid) => claims.find((c) => c.id === cid))
    .filter((c): c is ClaimRow => Boolean(c))
    .map((c) => `[${c.id}] ${claimAuditText(c)}`)
    .join("\n");

  return {
    scope: "report_sentences",
    items: items.map((s) => ({
      id: s.id,
      text: `${s.text} (claimIds: ${s.claimIds.join(",")})`,
    })),
    // Live run 28 Nov: sentences stating device counts or deadlines were rejected because those facts come
    // from code (fleet data, CRA clock), not from claims. They are shown here, labelled as engine facts.
    evidenceExcerpts:
      `Accepted claims cited by these sentences:\n${citedClaims}\n\n` +
      (engineFacts
        ? `Engine facts (computed by deterministic code, not by an agent):\n${engineFacts}\n\n`
        : "") +
      `Evidence:\n${excerpts}`,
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
