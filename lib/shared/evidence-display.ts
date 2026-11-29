import type { EvidenceView } from "./ui-types";

/** Short name from a purl or coordinate string, e.g. log4j-core 2.14.1 */
function shortCoord(coord: string): string {
  if (coord.startsWith("pkg:")) return shortPackageFromPurl(coord);
  const at = coord.lastIndexOf("@");
  if (at < 0) return coord;
  return `${coord.slice(0, at)} ${coord.slice(at + 1)}`;
}

export function shortPackageFromPurl(purl: string): string {
  const at = purl.lastIndexOf("@");
  if (at < 0) return purl.replace(/^pkg:[^/]+\//, "");
  const ver = purl.slice(at + 1).replace(/\*$/, "");
  const path = purl.slice(0, at);
  const name = path.split("/").pop() ?? path;
  const short =
    name.includes(":") || name.includes("%")
      ? decodeURIComponent(name.split(":").pop() ?? name)
      : name.replace(/^%40/, "@");
  return `${short} ${ver}`;
}

/** Parse one line of a repo SBOM excerpt into human dependency path text. */
export function formatSbomDependencyLine(line: string): string | null {
  const trimmed = line.trim().replace(/\s+\*$/, "");
  if (!trimmed.startsWith("pkg:")) return null;

  const locMatch = /\(([^)]+)\)\s*$/.exec(trimmed);
  const loc = locMatch?.[1];
  const core = locMatch ? trimmed.slice(0, locMatch.index).trim() : trimmed;

  const viaIdx = core.indexOf(" via ");
  const purl = viaIdx >= 0 ? core.slice(0, viaIdx) : core;
  const viaRaw = viaIdx >= 0 ? core.slice(viaIdx + 5) : "";

  const head = shortPackageFromPurl(purl);
  if (viaRaw) {
    const chain = viaRaw
      .split(" ← ")
      .map((v) => shortCoord(v.trim()))
      .join(" ← ");
    return loc ? `${head} ← ${chain} (${loc})` : `${head} ← ${chain}`;
  }
  return loc ? `${head} (${loc})` : head;
}

export function dependencyPathForEvidence(ev: EvidenceView): string | null {
  if (ev.kind !== "SBOM") return null;
  const lines = ev.excerpt.split("\n").map((l) => l.trim()).filter(Boolean);
  const vulnLine =
    lines.find((l) => l.includes(" via ") && l.includes("pkg:")) ??
    lines.find((l) => l.startsWith("pkg:"));
  if (!vulnLine) return null;
  return formatSbomDependencyLine(vulnLine);
}

export function githubPermalink(ev: EvidenceView): string | undefined {
  const url = ev.source?.url;
  return typeof url === "string" && url.includes("github.com") ? url : undefined;
}