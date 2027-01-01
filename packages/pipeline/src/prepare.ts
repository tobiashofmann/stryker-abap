// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { ABAP_LIB_DIR } from '@abap/stryker-abap-lib';
import {
  AbapProject,
  ENGINE_DIR,
  MAPPING_FILE,
  MAPPING_VERSION,
  TEST_LIST_FILE,
  MutatorFilter,
  createProjectRegistry,
  encodingOf,
  findMutations,
  mutatorPluginFiles,
  readMapping,
  readTestList,
  unknownMutatorNames,
  generateSchemataAsync,
  loadAbapGitFiles,
  toMappedCompileError,
  toMappedIgnored,
  toMappedMutant,
  writeMapping,
  writeTestList,
  selectChanged,
  type AbapProjectOptions,
  type AbapSourceFile,
  type AbapVersion,
  type SchemataResult,
  rejectMutants,
  switchedVariantAt,
  variantAt,
  DEFAULT_ABAP_VERSION,
  type FileChanges,
  type MappedSwitchMutant,
  type MutantMapping,
  type MutatorFilterOptions,
  type TestList,
} from '@abap/stryker-engine';
import { downport, type DownportOptions } from './downport.js';
import { absoluteOpenAbap, ensureOpenAbap, type OpenAbapOptions } from './open-abap.js';
import { installedVersion, runtimeWarning } from './runtime-version.js';
import {
  CACHE_FILE,
  cacheKey,
  cachedBuild,
  removeManifest,
  writeManifest,
  type CacheInputs,
  type StageTiming,
} from './prepare-cache.js';
import { invalidJavaScript, postprocess, type SwitchPoint } from './postprocess.js';
import { collectTests } from './test-list.js';
import {
  objectKeyOf,
  objectLabel,
  transpileSkippingBroken,
  type TranspileIssue,
  type TranspileSetup,
} from './transpile.js';
import { readTranspileConfig, type ProjectTranspileConfig, type SkippedTest } from './transpile-config.js';
import { claimWorkDir, openAbapDir } from './work-dir.js';

/** Default output folder, relative to the project. */
export const DEFAULT_OUT_DIR = '.stryker-abap';

/** Folder inside the output folder for the switch class of `@abap/stryker-abap-lib`. */
const LIB_FOLDER = 'stryker-abap-lib';

/** The switch class: without it no mutant works, so it is never left out of the build. */
const SWITCH_CLASS_KEY = 'zcl_stryker_abap.clas';

export interface PrepareOptions {
  /** Project root; relative paths are resolved against it. Default: the current working directory */
  readonly projectDir?: string;
  /** Folders with the ABAP sources to mutate, in abapGit format; inside the project */
  readonly sourceDirs: readonly string[];
  /**
   * ABAP folders the code needs but which are not mutated, e.g. Z objects of other packages and DDIC stubs. They are
   * loaded for the syntax check of the mutants and transpiled; they may lie outside the project
   */
  readonly dependencyDirs?: readonly string[];
  /**
   * open-abap, the standard classes the transpiled tests need (`CL_ABAP_UNIT_ASSERT`, …). Default: clone the tested
   * commit from GitHub on the first run and reuse it from the cache; `{ dir }` uses an existing checkout; `false`
   * leaves it out (for code without unit tests or when `dependencyDirs` brings it)
   */
  readonly openAbap?: OpenAbapOptions | false;
  /** Folder for downloads such as open-abap; default `.stryker-abap/cache` in the project */
  readonly cacheDir?: string;
  /** Output folder; default `.stryker-abap` */
  readonly outDir?: string;
  /**
   * Globs of the ABAP files to mutate, relative to the project, `!` excludes (Stryker's `mutate`); default: all files
   * of `sourceDirs`. Files outside the globs are still loaded, checked and transpiled, just not mutated
   */
  readonly mutate?: readonly string[];
  /**
   * Mutate only what changed ({@link changesSince}): the changed code units, and the whole object where its tests
   * changed. In addition to {@link mutate}. Default: everything
   */
  readonly changes?: FileChanges;
  /** Which mutators run (`abap.mutators`); default: all except those that are off by default */
  readonly mutators?: MutatorFilterOptions;
  /** Files with declarative rules (`abap.customRules`), relative to the project */
  readonly customRules?: readonly string[];
  /** Globs of mutator plugins (`abap.mutatorPlugins`), relative to the project */
  readonly mutatorPlugins?: readonly string[];
  /** ABAP version of parser and syntax check (`abap.version`); default 7.57 */
  readonly version?: AbapVersion;
  /** Downport before transpiling (`abap.downport`); default off (ADR-001) */
  readonly downport?: boolean | DownportOptions;
  /** Module the generated test runner calls first, e.g. to connect SQLite for Open SQL */
  readonly setup?: TranspileSetup;
  /**
   * The `abap_transpile.json` with which the project runs its unit tests on Node.js already (`abap.transpileConfig`): its
   * file filters (for `sourceDirs`), skipped tests, setup and transpiler options apply; folders and `libs` do not
   */
  readonly transpileConfig?: string;
  /** Unit tests to leave out (`abap.skipTests`), in addition to those of {@link transpileConfig} */
  readonly skipTests?: readonly SkippedTest[];
  /** Leave out test classes with `RISK LEVEL CRITICAL` (`abap.skipCritical`); default `false` */
  readonly skipCritical?: boolean;
  /** Replace the switch points with `true` literals for Stryker; default `true`. Off only to check neutrality */
  readonly postprocess?: boolean;
  /**
   * Reuse the last build in the output folder when sources, dependencies, rules, plugins, options and the versions of
   * stryker-abap, abaplint and the transpiler are unchanged (`abap.cache`); default `true`
   */
  readonly cache?: boolean;
  /**
   * Most worker threads for the syntax check of the variants; default one per CPU core, at most four. The result does not depend on
   * it, so it is not part of the cache key
   */
  readonly variantWorkers?: number;
}

export interface PrepareResult {
  /** Absolute output folder */
  readonly outDir: string;
  /** Absolute folder of the ABAP with switch points */
  readonly abapDir: string;
  /** Absolute folder of the transpiled JavaScript; `index.mjs` runs the unit tests */
  readonly outputDir: string;
  /** Absolute path of `mapping.json` */
  readonly mappingFile: string;
  readonly mapping: MutantMapping;
  /** Absolute path of `tests.json`, the ABAP Unit tests of the mutated objects for the TestRunner `abap-unit` */
  readonly testListFile: string;
  readonly testList: TestList;
  /** Warnings for the user, e.g. an object left out because of errors or an unknown name in a `Stryker disable` comment */
  readonly warnings: readonly string[];
  /** `true` if the build in the output folder was reused because nothing changed ({@link PrepareOptions.cache}) */
  readonly reused: boolean;
  /** Duration of each stage of this call; for a reused build only the cache check */
  readonly timings: readonly StageTiming[];
  /** The stages of the build itself; for a reused build those of the run that made it */
  readonly buildTimings: readonly StageTiming[];
}

/**
 * Builds the transpiled project with all ABAP mutants as switch points:
 * find mutations, generate schemata, optional downport, transpile, postprocess and write the mapping file.
 * Mutants that are not valid ABAP are listed in the mapping as compile errors.
 */
export async function prepare(options: PrepareOptions): Promise<PrepareResult> {
  const projectDir = path.resolve(options.projectDir ?? process.cwd());
  const outDir = path.resolve(projectDir, options.outDir ?? DEFAULT_OUT_DIR);
  const abapDir = path.join(outDir, 'abap');
  const outputDir = path.join(outDir, 'output');
  const mappingFile = path.join(outDir, MAPPING_FILE);
  const testListFile = path.join(outDir, TEST_LIST_FILE);

  const manifestFile = path.join(outDir, CACHE_FILE);
  const timings: StageTiming[] = [];
  let lapStart = performance.now();
  const lap = (stage: string) => {
    const now = performance.now();
    timings.push({ stage, ms: Math.round(now - lapStart) });
    lapStart = now;
  };

  const dependencyDirs = (options.dependencyDirs ?? []).map((d) => path.resolve(projectDir, d));
  const cacheDir = path.resolve(projectDir, options.cacheDir ?? path.join(DEFAULT_OUT_DIR, 'cache'));
  const own = await readTranspileConfig(projectDir, options.transpileConfig);
  const setup =
    options.setup === undefined
      ? own.setup
      : { ...options.setup, filename: path.resolve(projectDir, options.setup.filename) };
  const openAbapOptions = absoluteOpenAbap(options.openAbap, projectDir);
  await claimWorkDir({
    projectDir,
    outDir,
    inputDirs: [...options.sourceDirs.map((d) => path.resolve(projectDir, d)), ...dependencyDirs],
    others: [cacheDir, ...openAbapDir(openAbapOptions), ...(setup === undefined ? [] : [setup.filename])],
  });
  const openAbap = openAbapOptions === false ? [] : [await ensureOpenAbap(openAbapOptions ?? {}, cacheDir)];
  const ownDir = path.dirname(fileURLToPath(import.meta.url));
  lap('open-abap');

  const key = await cacheKey(
    await cacheInputs(options, { projectDir, outDir, dependencyDirs, openAbap, ownDir, outputDir }),
  );
  if (options.cache !== false) {
    const cached = await cachedBuild(manifestFile, key, [mappingFile, testListFile, path.join(outputDir, 'index.mjs')]);
    if (cached !== undefined) {
      const mapping = await readMapping(mappingFile);
      const testList = await readTestList(testListFile);
      lap('cache check (reused)');
      return {
        outDir,
        abapDir,
        outputDir,
        mappingFile,
        mapping,
        testListFile,
        testList,
        warnings: cached.warnings,
        reused: true,
        timings,
        buildTimings: cached.timings,
      };
    }
  }
  // A build that stops half-way must not look cached
  await removeManifest(manifestFile);
  lap('cache check');

  const { files, filtered } = await loadSources(projectDir, options.sourceDirs, own.isIncluded);
  const project = AbapProject.fromFiles(files, versionOf(options));
  lap('load and parse');
  const warnings: string[] = [];
  const otherRuntime = runtimeWarning(outputDir, ownDir);
  if (otherRuntime !== undefined) {
    warnings.push(otherRuntime);
  }
  // Also in a test class: abaplint reports the error for the whole object, so nothing of it is mutated
  const unparsed = Map.groupBy(
    project.unparsedStatements().filter(({ file }) => isMutated(file, options.mutate)),
    ({ file }) => objectLabel(objectKeyOf(file)),
  );
  for (const [label, places] of unparsed) {
    const lines = places.flatMap(({ file, lines }) =>
      lines.map((line) => `${path.posix.basename(file)}:${String(line)}`),
    );
    warnings.push(
      `${label} is not mutated: no valid ABAP in version ${options.version ?? DEFAULT_ABAP_VERSION} at ` +
        `${lines.slice(0, 3).join(', ')}${lines.length > 3 ? ` and ${String(lines.length - 3)} more` : ''}; for newer syntax set abap.version`,
    );
  }
  const registry = await createProjectRegistry({
    projectDir,
    ...(options.customRules === undefined ? {} : { customRules: options.customRules }),
    ...(options.mutatorPlugins === undefined ? {} : { mutatorPlugins: options.mutatorPlugins }),
  });
  const unknownNames = unknownMutatorNames(options.mutators ?? {}, registry);
  if (unknownNames.length > 0) {
    throw new Error(`${unknownNames.join('\n')}\nRun "stryker-abap list-mutators" for all names.`);
  }
  const found = findMutations(project, {
    registry,
    filter: new MutatorFilter(options.mutators),
    onWarning: (message) => warnings.push(message),
  }).filter((m) => isMutated(m.file, options.mutate));
  const mutations = options.changes === undefined ? found : selectChanged(project, found, options.changes);
  lap('find mutations');
  // Without open-abap, a class that inherits from cx_static_check, and every class that uses it, would have errors; the
  // same without the files the project's own filters keep from the transpiler
  let schemata = await generateSchemataAsync(project, mutations, {
    ...versionOf(options),
    dependencies: firstOfEachObject([files, filtered, ...(await loadDependencies([...dependencyDirs, ...openAbap]))]),
    ...(options.variantWorkers === undefined ? {} : { workers: options.variantWorkers }),
  });
  lap('schemata and syntax check');

  await rm(abapDir, { recursive: true, force: true });
  await rm(outputDir, { recursive: true, force: true });
  await writeSources(abapDir, schemata.files);
  const downportOptions = options.downport === true ? {} : options.downport === false ? undefined : options.downport;
  const downportSources = async () => {
    if (downportOptions !== undefined) {
      await downport(abapDir, path.join(outDir, 'abaplint-downport.json'), downportOptions);
    }
  };
  await downportSources();
  if (downportOptions !== undefined) {
    lap('downport');
  }

  await mkdir(outputDir, { recursive: true });
  let output: PostprocessedOutput | undefined;
  const skipped = await transpileSkippingBroken(
    {
      inputDirs: [abapDir, ...dependencyDirs, ...openAbap],
      outputDir,
      configFile: path.join(outDir, 'abap_transpile.json'),
      ...(setup === undefined ? {} : { setup }),
      options: own.options,
      skip: [...own.skip, ...(options.skipTests ?? [])],
    },
    [abapDir],
    [SWITCH_CLASS_KEY],
    async (issues) => {
      const { solved, reasons } = await brokenByMutants(
        schemata,
        issues,
        downportOptions === undefined ? undefined : abapDir,
      );
      if (reasons.size > 0) {
        const before = new Map(schemata.files.map((f) => [f.path, f.content]));
        schemata = rejectMutants(schemata, reasons);
        await writeSources(
          abapDir,
          schemata.files.filter((f) => before.get(f.path) !== f.content),
        );
        await downportSources();
      }
      return solved;
    },
    async () => {
      output = await postprocessOutput(outDir, outputDir);
      return output.issues;
    },
  );
  for (const { key, reason } of skipped) {
    warnings.push(`${objectLabel(key)} is left out with its mutants and tests, it cannot be transpiled: ${reason}`);
  }
  for (const { type, name, reason } of schemata.invalidObjects) {
    // Named once: some of these objects still transpile and serve the tests of others
    if (!unparsed.has(`${type} ${name}`) && !skipped.some((s) => objectLabel(s.key) === `${type} ${name}`)) {
      warnings.push(`${type} ${name} is not mutated, it has syntax errors: ${reason}`);
    }
  }
  const skippedKeys = new Set(skipped.map((s) => s.key));
  const isBuilt = (m: { readonly file: string }) => !skippedKeys.has(objectKeyOf(m.file));
  const mutants = schemata.mutants.filter(isBuilt);
  if (mutants.length === 0 && (schemata.mutants.length > 0 || schemata.invalidObjects.length > 0)) {
    // Not an empty success: a CI run would look green although nothing was tested
    throw new Error(`Every object with mutants has errors, nothing is left to test:\n${warnings.join('\n')}`);
  }
  const { code, switchPoints } = output!;
  if (options.postprocess !== false) {
    await Promise.all([...code].map(([file, content]) => writeFile(file, content)));
  }
  lap('transpile and postprocess');
  const placed = new Map(mutants.map((m) => [m.id, m]));
  const missing = [...placed.keys()].filter((id) => !switchPoints.has(id));
  const unknown = [...switchPoints.keys()].filter((id) => !placed.has(id));
  if (missing.length > 0 || unknown.length > 0) {
    throw new Error(
      `The transpiled code does not match the schemata: ${missing.length} switch points missing (${missing
        .slice(0, 5)
        .join(', ')}), ${unknown.length} unknown (${unknown.slice(0, 5).join(', ')})`,
    );
  }
  const mapping: MutantMapping = {
    version: MAPPING_VERSION,
    mutants: mutants.map((m): MappedSwitchMutant => {
      const { file, line, column } = switchPoints.get(m.id)!;
      return { ...toMappedMutant(m), js: { file, line, column } };
    }),
    compileErrors: schemata.compileErrors.filter(isBuilt).map(toMappedCompileError),
    ignored: schemata.ignored.filter(isBuilt).map(toMappedIgnored),
  };
  await writeMapping(mappingFile, mapping);
  const objectNames = new Set(
    files.filter((f) => !skippedKeys.has(objectKeyOf(f.path))).map((f) => objectNameOf(f.path)),
  );
  const testList = await collectTests(outputDir, objectNames, project.testClasses(), options.skipCritical);
  await writeTestList(testListFile, testList);
  lap('mapping and tests');
  await writeManifest(manifestFile, { key, warnings, timings });
  return {
    outDir,
    abapDir,
    outputDir,
    mappingFile,
    mapping,
    testListFile,
    testList,
    warnings,
    reused: false,
    timings,
    buildTimings: timings,
  };
}

/**
 * What the build depends on, for the cache key: the options, the versions of abaplint and the transpiler, the code of
 * stryker-abap (engine, pipeline, switch class) and the contents of sources, dependencies, open-abap, rules
 * files and plugin modules. Not covered: modules a plugin imports, and the setup module (the tests import it at run
 * time, so its contents do not change the build).
 */
async function cacheInputs(
  options: PrepareOptions,
  dirs: {
    projectDir: string;
    outDir: string;
    dependencyDirs: readonly string[];
    openAbap: readonly string[];
    ownDir: string;
    outputDir: string;
  },
): Promise<CacheInputs> {
  const { projectDir } = dirs;
  return {
    settings: {
      sourceDirs: options.sourceDirs,
      dependencyDirs: options.dependencyDirs ?? [],
      mutate: options.mutate ?? null,
      changes: options.changes === undefined ? null : [...options.changes],
      mutators: options.mutators ?? null,
      customRules: options.customRules ?? [],
      mutatorPlugins: options.mutatorPlugins ?? [],
      version: options.version ?? null,
      downport: options.downport ?? false,
      setup: options.setup ?? null,
      transpileConfig: options.transpileConfig ?? null,
      skipTests: options.skipTests ?? [],
      skipCritical: options.skipCritical ?? false,
      postprocess: options.postprocess ?? true,
      openAbap: options.openAbap ?? {},
      outDir: path.relative(projectDir, dirs.outDir),
      versions: {
        core: installedVersion(ENGINE_DIR, '@abaplint/core'),
        cli: installedVersion(dirs.ownDir, '@abaplint/cli'),
        transpiler: installedVersion(dirs.ownDir, '@abaplint/transpiler-cli'),
        runtime: installedVersion(dirs.outputDir, '@abaplint/runtime'),
      },
    },
    folders: [
      ...options.sourceDirs.map((d) => ({ label: `source:${d}`, dir: path.resolve(projectDir, d) })),
      ...dirs.dependencyDirs.map((dir, i) => ({ label: `dependency:${String(i)}`, dir })),
      ...dirs.openAbap.map((dir) => ({ label: 'open-abap', dir })),
      { label: 'abap-lib', dir: ABAP_LIB_DIR },
      { label: 'engine', dir: ENGINE_DIR },
      { label: 'pipeline', dir: dirs.ownDir },
    ],
    files: [
      ...(options.transpileConfig === undefined
        ? []
        : [{ label: 'transpile-config', file: path.resolve(projectDir, options.transpileConfig) }]),
      ...(options.customRules ?? []).map((f) => ({ label: `rules:${f}`, file: path.resolve(projectDir, f) })),
      ...(await mutatorPluginFiles(options.mutatorPlugins ?? [], projectDir)).map((file) => ({
        label: `plugin:${path.relative(projectDir, file).split(path.sep).join('/')}`,
        file,
      })),
    ],
    exclude: [dirs.outDir],
  };
}

async function writeSources(dir: string, files: readonly AbapSourceFile[]): Promise<void> {
  for (const file of files) {
    const target = path.join(dir, ...file.path.split('/'));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.content, encodingOf(file.path));
  }
}

/**
 * The errors of the transpiler that only mutants cause: it checks for an older ABAP release than the syntax check before
 * and has rules of its own, or it makes invalid JavaScript of a mutant. An object with an error in its original code is
 * broken without mutants and not listed. `downported`: the folder with the transpiled ABAP if its lines are not those of
 * the schemata.
 */
async function brokenByMutants(
  schemata: SchemataResult,
  issues: readonly TranspileIssue[],
  downported?: string,
): Promise<{ solved: Set<TranspileIssue>; reasons: Map<string, string> }> {
  const solved = new Set<TranspileIssue>();
  const reasons = new Map<string, string>();
  const paths = new Map(schemata.files.map((f) => [path.posix.basename(f.path).toLowerCase(), f.path]));
  for (const own of Map.groupBy(issues, (issue) => objectKeyOf(issue.file)).values()) {
    const mutants = await Promise.all(
      own.map(async ({ mutant, file, line }) => {
        const source = paths.get(path.posix.basename(file).toLowerCase());
        if (mutant !== undefined || source === undefined) {
          return mutant;
        }
        return downported === undefined
          ? variantAt(schemata, source, line)?.id
          : switchedVariantAt(source, await readFile(path.join(downported, ...source.split('/')), 'utf8'), line);
      }),
    );
    if (mutants.every((m) => m !== undefined)) {
      own.forEach((issue, i) => {
        solved.add(issue);
        reasons.set(mutants[i]!, issue.message);
      });
    }
  }
  return { solved, reasons };
}

function versionOf({ version }: { readonly version?: AbapVersion }): AbapProjectOptions {
  return version === undefined ? {} : { version };
}

/**
 * The sources of all folders, paths relative to the project, plus the switch class unless the project has it. `filtered`
 * are those the filters of the project's `abap_transpile.json` leave out: only for the syntax check.
 */
async function loadSources(
  projectDir: string,
  sourceDirs: readonly string[],
  isIncluded: ProjectTranspileConfig['isIncluded'],
): Promise<{ files: AbapSourceFile[]; filtered: AbapSourceFile[] }> {
  const files: AbapSourceFile[] = [];
  const filtered: AbapSourceFile[] = [];
  for (const dir of sourceDirs) {
    const absolute = path.resolve(projectDir, dir);
    const relative = path.relative(projectDir, absolute).split(path.sep).join('/');
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new Error(`Source folder ${dir} is outside the project ${projectDir}`);
    }
    for (const file of await loadAbapGitFiles(absolute)) {
      const target = isIncluded(path.join(absolute, file.path)) ? files : filtered;
      target.push({ path: relative === '' ? file.path : `${relative}/${file.path}`, content: file.content });
    }
  }
  const hasSwitchClass = files.some((f) => /(^|\/)zcl_stryker_abap\.clas\.abap$/i.test(f.path));
  if (!hasSwitchClass) {
    // Without its unit tests: they would need open-abap and would run as tests of the user's project
    for (const file of await loadAbapGitFiles(ABAP_LIB_DIR)) {
      if (!file.path.toLowerCase().endsWith('.testclasses.abap')) {
        files.push({ path: `${LIB_FOLDER}/${file.path}`, content: file.content });
      }
    }
  }
  return { files, filtered };
}

/** Whether the file matches the `mutate` globs: at least one positive glob and no `!` glob. */
export function isMutated(file: string, globs: readonly string[] | undefined): boolean {
  if (globs === undefined) {
    return true;
  }
  const include = globs.filter((g) => !g.startsWith('!'));
  const exclude = globs.filter((g) => g.startsWith('!')).map((g) => g.slice(1));
  return (
    (include.length === 0 || include.some((g) => path.posix.matchesGlob(file, g))) &&
    !exclude.some((g) => path.posix.matchesGlob(file, g))
  );
}

/** Object name of an abapGit file, upper case: `src/zcl_x.clas.testclasses.abap` → `ZCL_X`, `#ui2#cl_json` → `/UI2/CL_JSON`. */
export function objectNameOf(file: string): string {
  const name = path.posix.basename(file);
  return name.slice(0, name.indexOf('.')).replaceAll('#', '/').toUpperCase();
}

/** The files of each dependency folder; each folder gets its own path prefix, so equal names do not collide. */
async function loadDependencies(dirs: readonly string[]): Promise<AbapSourceFile[][]> {
  return Promise.all(
    dirs.map(async (dir, index) =>
      (await loadAbapGitFiles(dir)).map(({ path: file, content }) => ({
        path: `dependency-${String(index)}/${file}`,
        content,
      })),
    ),
  );
}

/**
 * The files of all groups after the first, without objects an earlier group has already: abaplint would merge the files
 * of both, e.g. the test classes open-abap has for a class the project brings itself.
 */
function firstOfEachObject([own = [], ...groups]: readonly (readonly AbapSourceFile[])[]): AbapSourceFile[] {
  const known = new Set(own.map((f) => objectKeyOf(f.path)));
  return groups.flatMap((group) => {
    const added = group.filter((f) => !known.has(objectKeyOf(f.path)));
    added.forEach((f) => known.add(objectKeyOf(f.path)));
    return added;
  });
}

/** The postprocessed modules (absolute path to code), the switch points in them and the errors of invalid ones. */
interface PostprocessedOutput {
  readonly code: ReadonlyMap<string, string>;
  readonly switchPoints: ReadonlyMap<string, SwitchPoint & { file: string }>;
  readonly issues: readonly TranspileIssue[];
}

/**
 * Finds the switch points in the transpiled modules, replaces them with `true` literals and registers global data, without
 * writing anything. Only modules that call the switch class, function groups and programs are parsed.
 */
async function postprocessOutput(outDir: string, outputDir: string): Promise<PostprocessedOutput> {
  const code = new Map<string, string>();
  const switchPoints = new Map<string, SwitchPoint & { file: string }>();
  const issues: TranspileIssue[] = [];
  for (const file of await modules(outputDir)) {
    const transpiled = await readFile(file, 'utf8');
    if (!transpiled.includes("['ZCL_STRYKER_ABAP'].original(") && !/\.(fugr|prog)\.mjs$/.test(file)) {
      continue;
    }
    let result;
    try {
      result = postprocess(transpiled);
    } catch (error) {
      const invalid = invalidJavaScript(transpiled);
      if (invalid.length === 0) {
        throw error;
      }
      // Named like the ABAP file, so that the object can be found: `%23ns%23cl_x.clas.mjs`
      const name = decodeURIComponent(path.basename(file));
      issues.push(...invalid.map((e) => ({ ...e, file: name, message: `no valid JavaScript: ${e.message}` })));
      continue;
    }
    const relative = path.relative(outDir, file).split(path.sep).join('/');
    for (const point of result.switchPoints) {
      if (switchPoints.has(point.id)) {
        throw new Error(`Switch point ${point.id} occurs more than once in the transpiled code`);
      }
      switchPoints.set(point.id, { ...point, file: relative });
    }
    code.set(file, result.code);
  }
  return { code, switchPoints, issues };
}

async function modules(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith('.mjs'))
    .map((e) => path.join(e.parentPath, e.name))
    .sort();
}
