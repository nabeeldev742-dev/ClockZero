import type { RepoEcosystem } from "./types";

/** Package URL encoding per CycloneDX / OSV conventions. */
export function toPurl(
  ecosystem: RepoEcosystem,
  name: string,
  version: string,
): string {
  const v = encodeURIComponent(version);
  switch (ecosystem) {
    case "maven": {
      const [group, artifact] = splitMaven(name);
      return `pkg:maven/${encodeMaven(group)}/${encodeMaven(artifact)}@${v}`;
    }
    case "npm": {
      if (name.startsWith("@")) {
        const [scope, pkg] = name.split("/", 2);
        return `pkg:npm/${encodeURIComponent(scope!)}/${encodeURIComponent(pkg!)}@${v}`;
      }
      return `pkg:npm/${encodeURIComponent(name)}@${v}`;
    }
    case "pypi":
      return `pkg:pypi/${encodeURIComponent(name.toLowerCase())}@${v}`;
    case "go":
      return `pkg:golang/${encodeURIComponent(name)}@${v}`;
    default:
      return `pkg:generic/${encodeURIComponent(name)}@${v}`;
  }
}

function splitMaven(name: string): [string, string] {
  const i = name.lastIndexOf(":");
  if (i < 0) return ["", name];
  return [name.slice(0, i), name.slice(i + 1)];
}

function encodeMaven(part: string): string {
  return encodeURIComponent(part);
}