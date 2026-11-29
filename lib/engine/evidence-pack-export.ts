import { verifyChain } from "@/lib/domain/hashchain";

import { getScenario } from "./scenario";
import type { RunSnapshot } from "./types";

const HOW_TO_VERIFY =
  "Recompute sha256 over each event (see lib/domain/hashchain.ts) and compare hash/prevHash in order.";

export function evidencePackFromSnapshot(snapshot: RunSnapshot) {
  const scenario = getScenario(snapshot.run);
  const chain = verifyChain(snapshot.events);

  return {
    format: "clockzero-evidence-pack/1" as const,
    generatedAt: new Date().toISOString(),
    run: {
      id: snapshot.run.id,
      cve: snapshot.run.cve,
      scenario: snapshot.run.scenario,
      kind: scenario.kind,
      status: snapshot.run.status,
      ...(scenario.repo ? { repo: scenario.repo } : {}),
      createdAt:
        snapshot.run.createdAt ?? snapshot.run.awarenessAt ?? undefined,
    },
    decisions: snapshot.decisions,
    claims: snapshot.claims,
    evidence: snapshot.evidence,
    verdicts: snapshot.verdicts,
    reports: snapshot.reports.map((r) => ({
      id: r.id,
      kind: r.kind,
      status: r.status,
      approvedBy: r.approvedBy ?? undefined,
      approvedAt: r.approvedAt ?? undefined,
      sentences: r.sentences,
    })),
    events: snapshot.events.map((e) => ({
      seq: e.seq,
      at: e.at,
      agent: e.agent,
      kind: e.kind,
      payload: e.payload,
      prevHash: e.prevHash,
      hash: e.hash,
    })),
    chain: { ...chain, algorithm: "sha256" as const },
    howToVerify: HOW_TO_VERIFY,
  };
}