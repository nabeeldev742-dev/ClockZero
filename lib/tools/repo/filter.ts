const ALLOWED_EXT = new Set([
  ".java",
  ".kt",
  ".kts",
  ".scala",
  ".groovy",
  ".gradle",
  ".xml",
  ".properties",
  ".yml",
  ".yaml",
  ".json",
  ".js",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".py",
  ".go",
  ".mod",
  ".toml",
  ".cfg",
  ".ini",
  ".txt",
  ".md",
  ".lock",
]);

const EXCLUDED_DIRS = [
  "node_modules/",
  "vendor/",
  "build/",
  "dist/",
  "target/",
  ".git/",
  "out/",
  ".idea/",
  "coverage/",
];

function basename(path: string): string {
  const i = path.lastIndexOf("/");
  return i >= 0 ? path.slice(i + 1) : path;
}

function hasExcludedDir(path: string): boolean {
  const norm = path.startsWith("/") ? path.slice(1) : path;
  const lower = norm.toLowerCase();
  return EXCLUDED_DIRS.some(
    (d) => lower === d.slice(0, -1) || lower.includes(d),
  );
}

/** Returns true when a snapshot path should be kept (text / manifest files). */
export function isRelevantFile(path: string, maxFileBytes?: number): boolean {
  const norm = path.replace(/\\/g, "/");
  if (hasExcludedDir(norm)) return false;
  const base = basename(norm);
  if (base === "Dockerfile") return true;
  const dot = base.lastIndexOf(".");
  if (dot < 0) return false;
  const ext = base.slice(dot).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) return false;
  if (maxFileBytes !== undefined && maxFileBytes <= 0) return false;
  return true;
}