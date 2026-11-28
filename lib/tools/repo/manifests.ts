import type { DirectDep, ExtractedFile, RepoEcosystem } from "./types";

const RANGE_RE = /^[\^~><=*x\s]/;

const GRADLE_TEST_CONFIGS =
  /^(testImplementation|testRuntimeOnly|testCompileOnly|testAnnotationProcessor)\s+/;

export type ParseManifestsResult = {
  direct: DirectDep[];
  excludedDevOrTest: DirectDep[];
};

function lineOf(content: string, index: number): number {
  return content.slice(0, index).split("\n").length;
}

function add(
  out: DirectDep[],
  ecosystem: RepoEcosystem,
  name: string,
  version: string | null,
  file: string,
  line: number,
  declared?: string,
): void {
  out.push({ ecosystem, name, version, file, line, declared });
}

function hasLockfile(files: ExtractedFile[]): boolean {
  return files.some((f) => f.path.endsWith("package-lock.json"));
}

export function parseManifests(files: ExtractedFile[]): ParseManifestsResult {
  const deps: DirectDep[] = [];
  const excluded: DirectDep[] = [];
  const withLock = hasLockfile(files);
  let springBootVersion: string | null = null;

  for (const file of files) {
    const base = file.path.split("/").pop() ?? file.path;
    if (base === "pom.xml") {
      parsePom(file, deps, excluded, (v) => {
        springBootVersion = v ?? springBootVersion;
      });
    } else if (base === "build.gradle" || base === "build.gradle.kts") {
      const pluginVer = parseGradle(file, deps, excluded);
      if (pluginVer) springBootVersion = springBootVersion ?? pluginVer;
    } else if (base === "package-lock.json") {
      parsePackageLock(file, deps, excluded);
    } else if (base === "package.json" && !withLock) {
      parsePackageJson(file, deps, excluded);
    } else if (/^requirements[^/]*\.txt$/i.test(base)) {
      parseRequirements(file, deps);
    } else if (base === "go.mod") {
      parseGoMod(file, deps);
    }
  }

  applySpringBootRule(deps, springBootVersion);
  return {
    direct: dedupeDirect(deps),
    excludedDevOrTest: dedupeDirect(excluded),
  };
}

function dedupeDirect(deps: DirectDep[]): DirectDep[] {
  const seen = new Set<string>();
  const out: DirectDep[] = [];
  for (const d of deps) {
    const key = `${d.ecosystem}:${d.name}:${d.file}:${d.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(d);
  }
  return out;
}

function applySpringBootRule(deps: DirectDep[], springVersion: string | null) {
  if (!springVersion) return;
  for (const d of deps) {
    if (
      d.ecosystem === "maven" &&
      d.name.startsWith("org.springframework.boot:") &&
      d.version === null
    ) {
      d.version = springVersion;
    }
  }
}

function parsePom(
  file: ExtractedFile,
  out: DirectDep[],
  excluded: DirectDep[],
  onSpring: (v: string | null) => void,
) {
  const content = file.content;
  const props = new Map<string, string>();
  let m: RegExpExecArray | null;
  const propertiesBlock = content.match(/<properties>([\s\S]*?)<\/properties>/);
  if (propertiesBlock) {
    const block = propertiesBlock[1]!;
    const inner = /<([\w.-]+)>([^<]*)<\/\1>/g;
    while ((m = inner.exec(block))) {
      props.set(m[1]!, m[2]!.trim());
    }
  }

  const parent = content.match(
    /<parent>[\s\S]*?<groupId>([^<]+)<\/groupId>[\s\S]*?<artifactId>([^<]+)<\/artifactId>[\s\S]*?<version>([^<]+)<\/version>/,
  );
  if (parent && parent[2] === "spring-boot-starter-parent") {
    onSpring(parent[3]!.trim());
  }

  const depBlockRe = /<dependency>([\s\S]*?)<\/dependency>/g;
  while ((m = depBlockRe.exec(content))) {
    const block = m[1]!;
    const scope = block.match(/<scope>\s*([^<]+)\s*<\/scope>/)?.[1]?.trim();
    const group = block.match(/<groupId>\s*([^<]+)\s*<\/groupId>/)?.[1]?.trim();
    const artifact = block
      .match(/<artifactId>\s*([^<]+)\s*<\/artifactId>/)?.[1]
      ?.trim();
    if (!group || !artifact) continue;
    let version =
      block.match(/<version>\s*([^<]*)\s*<\/version>/)?.[1]?.trim() ?? null;
    if (version?.startsWith("${") && version.endsWith("}")) {
      const key = version.slice(2, -1);
      version = props.get(key) ?? null;
    }
    if (version === "") version = null;
    const name = `${group}:${artifact}`;
    const line = lineOf(content, m.index);
    const target = scope === "test" || scope === "provided" ? excluded : out;
    add(target, "maven", name, version, file.path, line);
    if (group === "org.springframework.boot" && artifact.startsWith("spring-boot")) {
      onSpring(version);
    }
  }
}

function parseGradle(
  file: ExtractedFile,
  out: DirectDep[],
  excluded: DirectDep[],
): string | null {
  const content = file.content;
  let springPlugin: string | null = null;
  const pluginRe =
    /id\s+['"]org\.springframework\.boot['"]\s+version\s+['"]([^'"]+)['"]/g;
  let m = pluginRe.exec(content);
  if (m) springPlugin = m[1]!;

  const lines = content.split("\n");

  function targetAt(index: number): DirectDep[] {
    const line = lineOf(content, index) - 1;
    const text = lines[line] ?? "";
    const trimmed = text.trimStart();
    return GRADLE_TEST_CONFIGS.test(trimmed) ? excluded : out;
  }

  const coord3 =
    /['"]([a-zA-Z0-9_.-]+):([a-zA-Z0-9_.-]+):([^'"]+)['"]/g;
  while ((m = coord3.exec(content))) {
    const name = `${m[1]}:${m[2]}`;
    const ver = m[3]!.trim();
    const line = lineOf(content, m.index);
    const bucket = targetAt(m.index);
    if (ver.includes("$")) {
      add(bucket, "maven", name, null, file.path, line, ver);
    } else {
      add(bucket, "maven", name, ver, file.path, line);
    }
  }
  const coord2 =
    /['"]([a-zA-Z0-9_.-]+):([a-zA-Z0-9_.-]+)['"]/g;
  while ((m = coord2.exec(content))) {
    const name = `${m[1]}:${m[2]}`;
    const bucket = targetAt(m.index);
    if (
      bucket === out &&
      out.some((d) => d.name === name && d.file === file.path)
    ) {
      continue;
    }
    if (
      bucket === excluded &&
      excluded.some((d) => d.name === name && d.file === file.path)
    ) {
      continue;
    }
    const line = lineOf(content, m.index);
    add(bucket, "maven", name, null, file.path, line);
  }
  return springPlugin;
}

function parsePackageLock(
  file: ExtractedFile,
  out: DirectDep[],
  excluded: DirectDep[],
) {
  try {
    const json = JSON.parse(file.content) as {
      packages?: Record<
        string,
        { version?: string; dev?: boolean; devOptional?: boolean }
      >;
    };
    for (const [pkgPath, info] of Object.entries(json.packages ?? {})) {
      if (!pkgPath || pkgPath === "") continue;
      if (!info.version) continue;
      const name = pkgPath.startsWith("node_modules/")
        ? pkgPath.replace(/^node_modules\//, "")
        : pkgPath;
      const bucket =
        info.dev === true || info.devOptional === true ? excluded : out;
      add(bucket, "npm", name, info.version, file.path, 1);
    }
  } catch {
    /* ignore */
  }
}

function parsePackageJson(
  file: ExtractedFile,
  out: DirectDep[],
  excluded: DirectDep[],
) {
  try {
    const json = JSON.parse(file.content) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    for (const [name, ver] of Object.entries(json.dependencies ?? {})) {
      const line = findLine(file.content, name);
      if (RANGE_RE.test(ver) || ver.includes("x") || ver === "*") {
        add(out, "npm", name, null, file.path, line, ver);
      } else {
        add(out, "npm", name, ver.replace(/^v/, ""), file.path, line, ver);
      }
    }
    for (const [name, ver] of Object.entries(json.devDependencies ?? {})) {
      const line = findLine(file.content, name);
      if (RANGE_RE.test(ver) || ver.includes("x") || ver === "*") {
        add(excluded, "npm", name, null, file.path, line, ver);
      } else {
        add(
          excluded,
          "npm",
          name,
          ver.replace(/^v/, ""),
          file.path,
          line,
          ver,
        );
      }
    }
  } catch {
    /* ignore */
  }
}

function findLine(content: string, needle: string): number {
  const idx = content.indexOf(needle);
  return idx >= 0 ? lineOf(content, idx) : 1;
}

function parseRequirements(file: ExtractedFile, out: DirectDep[]) {
  const lines = file.content.split("\n");
  lines.forEach((line, i) => {
    const m = line.match(/^([a-zA-Z0-9_.-]+)==([^\s;#]+)/);
    if (m) {
      add(out, "pypi", m[1]!, m[2]!, file.path, i + 1);
    }
  });
}

function parseGoMod(file: ExtractedFile, out: DirectDep[]) {
  const lines = file.content.split("\n");
  let inRequire = false;
  lines.forEach((line, i) => {
    if (line.trim().startsWith("require (")) {
      inRequire = true;
      return;
    }
    if (inRequire && line.trim() === ")") {
      inRequire = false;
      return;
    }
    const single = line.match(/^\s*require\s+(\S+)\s+v?(\S+)/);
    if (single && !inRequire) {
      add(out, "go", single[1]!, single[2]!.replace(/^v/, ""), file.path, i + 1);
      return;
    }
    const block = line.match(/^\s*(\S+)\s+v?(\S+)/);
    if (!block) return;
    const ver = block[2]!.replace(/^v/, "");
    if (inRequire) {
      add(out, "go", block[1]!, ver, file.path, i + 1);
    }
  });
}