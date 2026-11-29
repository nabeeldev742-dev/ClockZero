import type { DirectDep, ExtractedFile, RepoEcosystem } from "./types";

const RANGE_RE = /^[\^~><=*x\s]/;

const GRADLE_TEST_CONFIGS =
  // `testImplementation 'g:a:v'` and `testImplementation('g:a:v')` / `("g:a:v")` (common in real builds).
  /^(testImplementation|testRuntimeOnly|testCompileOnly|testAnnotationProcessor)\s*[('"]/;

export type ParseManifestsResult = {
  direct: DirectDep[];
  excludedDevOrTest: DirectDep[];
  /**
   * Spring Boot version per build file (Maven parent or Gradle plugin). Per file, not per repo: real repos can
   * carry a Maven and a Gradle build on different Boot versions (spring-petclinic@d381fb6: pom 2.6.6, gradle 2.6.2).
   */
  springBootByFile: Record<string, string>;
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
  const springBootByFile: Record<string, string> = {};

  for (const file of files) {
    const base = file.path.split("/").pop() ?? file.path;
    if (base === "pom.xml") {
      parsePom(file, deps, excluded, (v) => {
        if (v) springBootByFile[file.path] = v;
      });
    } else if (base === "build.gradle" || base === "build.gradle.kts") {
      const dir = file.path.slice(0, file.path.length - base.length);
      const props = files.find((f) => f.path === `${dir}gradle.properties`);
      const pluginVer = parseGradle(file, deps, excluded, gradleVars(file.content, props?.content));
      if (pluginVer) springBootByFile[file.path] = pluginVer;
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

  applySpringBootRule(deps, springBootByFile);
  return {
    direct: dedupeDirect(deps),
    excludedDevOrTest: dedupeDirect(excluded),
    springBootByFile,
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

function applySpringBootRule(deps: DirectDep[], bootByFile: Record<string, string>) {
  for (const d of deps) {
    const bootVersion = bootByFile[d.file];
    if (
      bootVersion &&
      d.ecosystem === "maven" &&
      d.name.startsWith("org.springframework.boot:") &&
      d.version === null
    ) {
      d.version = bootVersion;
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

/**
 * Version variables a Gradle build defines: `ext.x = "v"`, `ext { x = 'v' }`, `def x = "v"`, `val x = "v"`, and
 * `x=v` in the sibling gradle.properties. Free check 29 Nov: spring-petclinic's `${webjarsBootstrapVersion}` left
 * gaps, so "not present" could not be proven.
 */
function gradleVars(build: string, properties?: string): Map<string, string> {
  const vars = new Map<string, string>();
  for (const line of (properties ?? "").split("\n")) {
    const m = line.match(/^\s*([\w.-]+)\s*[=:]\s*([^\s#]+)\s*$/);
    if (m) vars.set(m[1]!, m[2]!);
  }
  const re = /^\s*(?:ext\s*\{\s*)?(?:ext\.|def\s+|val\s+|set\(\s*["'])?([A-Za-z_][\w]*)["']?\s*[=,]\s*["']([^"'$]+)["']/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(build))) vars.set(m[1]!, m[2]!.trim());
  return vars;
}

function parseGradle(
  file: ExtractedFile,
  out: DirectDep[],
  excluded: DirectDep[],
  vars: Map<string, string> = new Map(),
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
    const raw = m[3]!.trim();
    // `${name}` / `$name` → the variable's value when the build defines it.
    const ver = raw.replace(/\$\{?([A-Za-z_][\w.]*)\}?/g, (whole, name: string) => vars.get(name) ?? whole);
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
  type V1Dep = { version?: string; dev?: boolean; dependencies?: Record<string, V1Dep> };
  try {
    const json = JSON.parse(file.content) as {
      packages?: Record<
        string,
        { version?: string; dev?: boolean; devOptional?: boolean }
      >;
      dependencies?: Record<string, V1Dep>;
    };
    if (json.packages) {
      for (const [pkgPath, info] of Object.entries(json.packages)) {
        if (!pkgPath || pkgPath === "") continue;
        if (!info.version) continue;
        // Nested copies (node_modules/a/node_modules/b) are real installed versions too: name = last segment.
        const name = pkgPath.slice(pkgPath.lastIndexOf("node_modules/") + "node_modules/".length);
        const bucket =
          info.dev === true || info.devOptional === true ? excluded : out;
        add(bucket, "npm", name, info.version, file.path, findLine(file.content, `"${pkgPath}"`));
      }
      return;
    }
    // lockfileVersion 1 (npm 5/6, common in older apps): nested `dependencies` maps.
    // Free intake check 29 Nov: a v1 lockfile yielded nothing, so systeminformation had no file:line evidence.
    const walk = (deps: Record<string, V1Dep>) => {
      for (const [name, info] of Object.entries(deps)) {
        if (info.version && !info.version.includes(":")) {
          add(info.dev ? excluded : out, "npm", name, info.version, file.path, findLine(file.content, `"${name}": {`));
        }
        if (info.dependencies) walk(info.dependencies);
      }
    };
    walk(json.dependencies ?? {});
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