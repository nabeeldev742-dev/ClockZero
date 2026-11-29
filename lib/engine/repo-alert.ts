import { z } from "zod";

import { withBundlers } from "@/lib/tools/bundled";
import { toPurl } from "@/lib/tools/repo/purl";
import type { RepoEcosystem } from "@/lib/tools/repo/types";
import { fetchJson } from "@/lib/infra/http";

const OsvVulnSchema = z.object({
  id: z.string(),
  summary: z.string().optional(),
  details: z.string().optional(),
  aliases: z.array(z.string()).optional(),
  affected: z
    .array(
      z.object({
        package: z
          .object({
            ecosystem: z.string().optional(),
            name: z.string().optional(),
            purl: z.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

function ecosystemNorm(raw?: string): RepoEcosystem | null {
  const e = raw?.toLowerCase() ?? "";
  if (e.includes("maven")) return "maven";
  if (e.includes("npm")) return "npm";
  if (e.includes("pypi")) return "pypi";
  if (e.includes("go")) return "go";
  return null;
}

function packageToPrefix(
  ecosystem: RepoEcosystem,
  name: string,
): string | null {
  if (!name) return null;
  if (ecosystem === "maven") {
    const coord = name.includes(":") ? name : name.replace("/", ":");
    const at = coord.lastIndexOf("@");
    const base = at >= 0 ? coord.slice(0, at) : coord;
    const [g, a] = base.includes(":")
      ? (base.split(":", 2) as [string, string])
      : ["", base];
    if (!a) return null;
    return toPurl("maven", `${g}:${a}`, "0").replace(/@0$/, "");
  }
  return toPurl(ecosystem, name, "0").replace(/@0$/, "");
}

type OsvVuln = z.infer<typeof OsvVulnSchema>;

/** purl prefixes (no version) of every package an OSV record lists as affected. Pure. */
export function affectedPrefixes(vuln: OsvVuln): string[] {
  const prefixes = new Set<string>();
  for (const aff of vuln.affected ?? []) {
    if (aff.package?.purl) {
      const at = aff.package.purl.lastIndexOf("@");
      prefixes.add(at >= 0 ? aff.package.purl.slice(0, at) : aff.package.purl);
      continue;
    }
    const eco = ecosystemNorm(aff.package?.ecosystem);
    const name = aff.package?.name;
    if (!eco || !name) continue;
    const prefix = packageToPrefix(eco, name);
    if (prefix) prefixes.add(prefix);
  }
  return [...prefixes];
}

async function getVuln(id: string): Promise<OsvVuln | null> {
  const fetched = await fetchJson(
    `https://api.osv.dev/v1/vulns/${encodeURIComponent(id)}`,
    {
      schema: OsvVulnSchema,
    },
  );
  return fetched.ok ? fetched.data : null;
}

/**
 * CVE → alert text + affected package prefixes. OSV's CVE records usually carry NO affected packages (verified
 * 29 Nov for CVE-2021-44228, CVE-2022-22965, CVE-2024-29041): the packages live in the aliased GitHub advisory
 * (GHSA-…). So when the CVE record lists none, follow up to 3 aliases and collect theirs.
 */
export async function fetchCveAlert(cve: string): Promise<{
  alertSummary: string;
  vulnerablePackages: string[];
}> {
  const vuln = await getVuln(cve);
  if (!vuln) {
    throw new Error(`OSV lookup failed for ${cve}`);
  }
  const prefixes = new Set(affectedPrefixes(vuln));
  let summary = vuln.summary?.trim() || "";
  if (prefixes.size === 0) {
    for (const alias of (vuln.aliases ?? [])
      .filter((a) => a !== cve)
      .slice(0, 3)) {
      const aliased = await getVuln(alias);
      if (!aliased) continue;
      for (const p of affectedPrefixes(aliased)) prefixes.add(p);
      summary ||= aliased.summary?.trim() ?? "";
    }
  }
  summary ||= vuln.details?.slice(0, 500)?.trim() || `Advisory ${cve}`;
  return { alertSummary: summary, vulnerablePackages: withBundlers([...prefixes]) };
}
