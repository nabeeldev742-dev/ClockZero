/**
 * Packages that frameworks ship as a private, bundled copy, so a lockfile never lists them. Without this, a Next.js
 * app on a vulnerable version reports React2Shell (CVE-2025-55182, react-server-dom-*) as "not present" — a false
 * all-clear (free intake check 29 Nov: l4rm4nd/CVE-2025-55182 with next@16.0.6).
 * Only WHERE to look comes from here; WHETHER a version is affected always comes from the bundler's own OSV advisory.
 * ponytail: hand-kept table (purl prefix -> bundling framework); extend when a new vendored-copy case is found.
 */
export const BUNDLED_IN: Record<string, string[]> = {
  "pkg:npm/react-server-dom-webpack": ["pkg:npm/next"],
  "pkg:npm/react-server-dom-turbopack": ["pkg:npm/next"],
};

export const BUNDLER_PREFIXES = new Set(Object.values(BUNDLED_IN).flat());

/** Affected prefixes plus the frameworks that bundle any of them. Pure. */
export function withBundlers(prefixes: string[]): string[] {
  return [...new Set([...prefixes, ...prefixes.flatMap((p) => BUNDLED_IN[p] ?? [])])];
}
