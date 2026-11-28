import type { RepoEcosystem } from "./types";

export type ParsedPurl = {
  ecosystem: RepoEcosystem;
  name: string;
  version: string;
};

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

/** Decode a Package URL into ecosystem coordinates. */
export function fromPurl(purl: string): ParsedPurl | null {
  if (!purl.startsWith("pkg:")) return null;
  const rest = purl.slice(4);
  const at = rest.lastIndexOf("@");
  if (at <= 0) return null;
  const version = decodeURIComponent(rest.slice(at + 1));
  const ecoAndName = rest.slice(0, at);
  const slash = ecoAndName.indexOf("/");
  if (slash < 0) return null;
  const ecoRaw = ecoAndName.slice(0, slash).toLowerCase();
  const nameRaw = ecoAndName.slice(slash + 1);

  if (ecoRaw === "maven") {
    const lastSlash = nameRaw.lastIndexOf("/");
    if (lastSlash < 0) return null;
    const group = decodeURIComponent(nameRaw.slice(0, lastSlash));
    const artifact = decodeURIComponent(nameRaw.slice(lastSlash + 1));
    return { ecosystem: "maven", name: `${group}:${artifact}`, version };
  }
  if (ecoRaw === "npm") {
    const decoded = decodeURIComponent(nameRaw.replace(/%2F/gi, "/"));
    const name = decoded.includes("/")
      ? decoded
      : decodeURIComponent(nameRaw);
    return { ecosystem: "npm", name, version };
  }
  if (ecoRaw === "pypi") {
    return {
      ecosystem: "pypi",
      name: decodeURIComponent(nameRaw),
      version,
    };
  }
  if (ecoRaw === "golang" || ecoRaw === "go") {
    return {
      ecosystem: "go",
      name: decodeURIComponent(nameRaw),
      version,
    };
  }
  return null;
}

function splitMaven(name: string): [string, string] {
  const i = name.lastIndexOf(":");
  if (i < 0) return ["", name];
  return [name.slice(0, i), name.slice(i + 1)];
}

function encodeMaven(part: string): string {
  return encodeURIComponent(part);
}