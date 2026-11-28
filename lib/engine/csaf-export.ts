import { buildCsafVex } from "@/lib/domain/csaf";
import type { RunSnapshot } from "./types";

export function csafFromSnapshot(snapshot: RunSnapshot) {
  const exposures = snapshot.claims.filter(
    (c) => c.status === "accepted" && c.type === "EXPOSURE" && c.releaseId,
  );
  return buildCsafVex({
    documentId: `clockzero-${snapshot.run.id}`,
    publisherName: "Nordwerk Heizsysteme GmbH (fictional)",
    vendor: "Nordwerk Heizsysteme GmbH",
    cve: snapshot.run.cve,
    title: `VEX status for ${snapshot.run.cve}`,
    currentRevisionDate: new Date().toISOString(),
    initialRevisionDate: new Date().toISOString(),
    releases: exposures.map((c) => ({
      releaseId: c.releaseId!,
      productId: c.releaseId!.split("@")[0] ?? c.releaseId!,
      productName: c.releaseId!.split("@")[0] ?? c.releaseId!,
      version: c.releaseId!.split("@")[1] ?? "",
      vex: c.vex!,
      justification: c.justification,
    })),
  });
}