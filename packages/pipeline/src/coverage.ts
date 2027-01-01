// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readdirSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AbapProject, loadAbapGitFiles, type AbapSourceFile, type AbapVersion } from '@abap/stryker-engine';
import libCoverage from 'istanbul-lib-coverage';
import libReport from 'istanbul-lib-report';
import reports from 'istanbul-reports';
import { absoluteOpenAbap, ensureOpenAbap, type OpenAbapOptions } from './open-abap.js';
import { DEFAULT_OUT_DIR, objectNameOf } from './prepare.js';
import { runNode, tail } from './run-node.js';
import { decodeMappings } from './source-map.js';
import {
  escapeRegExp,
  objectKeyOf,
  transpileSkippingBroken,
  type SkippedObject,
  type TranspileSetup,
} from './transpile.js';
import { readTranspileConfig, type ProjectTranspileConfig, type SkippedTest } from './transpile-config.js';
import { claimWorkDir, openAbapDir } from './work-dir.js';

/**
 * Statements that only frame code are not executable lines: `METHOD`, `CLASS … IMPLEMENTATION`, `FORM`, `FUNCTION`,
 * `MODULE` and every end statement (`ENDMETHOD`, `ENDIF`, `ENDLOOP`, …), as abaplint classifies them. Their source
 * map points to declarations or closing braces, which V8 counts with the block before (an `ENDIF` after a branch not
 * taken would count 0).
 */
const FRAME_STATEMENTS = new Set(['MethodImplementation', 'ClassImplementation', 'Form', 'FunctionModule', 'Module']);

export function isFrameStatement(type: string): boolean {
  return FRAME_STATEMENTS.has(type) || /^End[A-Z]/.test(type);
}

/** Default LCOV file, relative to the project. */
export const DEFAULT_LCOV_FILE = 'reports/coverage/lcov.info';

export interface LineCoverageOptions {
  /** Project root; default the current working directory */
  readonly projectDir?: string;
  /** Folders with the ABAP sources whose lines are reported, in abapGit format */
  readonly sourceDirs: readonly string[];
  /** ABAP folders the code needs (other Z packages, DDIC stubs); transpiled, not reported */
  readonly dependencyDirs?: readonly string[];
  /** ABAP version of the syntax, as for {@link prepare} */
  readonly version?: AbapVersion;
  /** open-abap, as for {@link prepare}; default clone of the tested commit, cached */
  readonly openAbap?: OpenAbapOptions | false;
  /** Folder for downloads; default `.stryker-abap/cache` */
  readonly cacheDir?: string;
  /** Output folder of stryker-abap; the coverage build goes to its subfolder `coverage` */
  readonly outDir?: string;
  /** Module the test run calls first, e.g. to connect SQLite for Open SQL */
  readonly setup?: TranspileSetup;
  /** The project's `abap_transpile.json`, as for {@link prepare} */
  readonly transpileConfig?: string;
  /** Unit tests to leave out, as for {@link prepare} */
  readonly skipTests?: readonly SkippedTest[];
  /** Leave out test classes with `RISK LEVEL CRITICAL`; default `false` */
  readonly skipCritical?: boolean;
  /** As `abap.authorityCheck` for the mutation run: `AUTHORITY-CHECK` fails unless a test grants it; default `false` */
  readonly authorityCheck?: boolean;
  /** LCOV file, relative to the project; default {@link DEFAULT_LCOV_FILE} */
  readonly reportFile?: string;
  /** Folder of the HTML report, relative to the project; default `html` next to the LCOV file; `false` for none */
  readonly htmlDir?: string | false;
}

/** The executable lines of one ABAP file and how often the tests ran them. */
export interface FileLineCoverage {
  /** Path relative to the project, forward slashes */
  readonly file: string;
  /** 1-based line → number of executions; lines without code are not listed */
  readonly lines: ReadonlyMap<number, number>;
}

export interface LineCoverageResult {
  /** Absolute path of the LCOV file */
  readonly reportFile: string;
  /** Absolute folder of the HTML report (`index.html`), if written */
  readonly htmlDir?: string;
  readonly files: readonly FileLineCoverage[];
  /** Objects whose test run failed (a red test or an error): their coverage still counts */
  readonly failedRuns: readonly { readonly object: string; readonly output: string }[];
  /** Objects left out because they cannot be transpiled, e.g. because a class they use is missing */
  readonly skipped: readonly SkippedObject[];
}

/** A transpiled module with a source map into the reported ABAP files. */
interface MappedModule {
  readonly url: string;
  /** Character offset in the module → reported file and 1-based line */
  readonly points: readonly { readonly offset: number; readonly file: string; readonly line: number }[];
}

interface V8Range {
  readonly startOffset: number;
  readonly endOffset: number;
  readonly count: number;
}

interface V8Script {
  readonly url: string;
  readonly functions: readonly { readonly ranges: readonly V8Range[] }[];
}

/**
 * Line coverage of the ABAP sources: transpiles the sources without mutants and with source maps,
 * runs the ABAP Unit tests of each object under V8 coverage (`NODE_V8_COVERAGE`) and maps the executed code back to
 * ABAP lines. A line counts as often as the most executed piece of code on it; the counts of the test runs add up.
 * Test classes are not reported. Writes LCOV.
 */
export async function lineCoverage(options: LineCoverageOptions): Promise<LineCoverageResult> {
  const projectDir = path.resolve(options.projectDir ?? process.cwd());
  const outDir = path.resolve(projectDir, options.outDir ?? DEFAULT_OUT_DIR);
  const coverageDir = path.join(outDir, 'coverage');
  const outputDir = path.join(coverageDir, 'output');
  const v8Dir = path.join(coverageDir, 'v8');
  const sourceDirs = options.sourceDirs.map((d) => path.resolve(projectDir, d));
  const dependencyDirs = (options.dependencyDirs ?? []).map((d) => path.resolve(projectDir, d));
  const cacheDir = path.resolve(projectDir, options.cacheDir ?? path.join(DEFAULT_OUT_DIR, 'cache'));
  const own = await readTranspileConfig(projectDir, options.transpileConfig);
  const setup =
    options.setup === undefined
      ? own.setup
      : { ...options.setup, filename: path.resolve(projectDir, options.setup.filename) };
  const reportFile = path.resolve(projectDir, options.reportFile ?? DEFAULT_LCOV_FILE);
  const htmlDir =
    options.htmlDir === false
      ? undefined
      : path.resolve(projectDir, options.htmlDir ?? path.join(path.dirname(reportFile), 'html'));
  if (htmlDir !== undefined) {
    checkHtmlDir(htmlDir);
  }
  const openAbapOptions = absoluteOpenAbap(options.openAbap, projectDir);
  await claimWorkDir({
    projectDir,
    outDir,
    inputDirs: [...sourceDirs, ...dependencyDirs],
    others: [cacheDir, ...openAbapDir(openAbapOptions), ...(setup === undefined ? [] : [setup.filename])],
  });
  const openAbap = openAbapOptions === false ? [] : [await ensureOpenAbap(openAbapOptions ?? {}, cacheDir)];

  await rm(coverageDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });
  const skipped = await transpileSkippingBroken(
    {
      inputDirs: [...sourceDirs, ...dependencyDirs, ...openAbap],
      outputDir,
      configFile: path.join(coverageDir, 'abap_transpile.json'),
      ...(setup === undefined ? {} : { setup }),
      options: own.options,
      skip: [...own.skip, ...(options.skipTests ?? [])],
      exclude: await excludedFiles(sourceDirs, own),
    },
    sourceDirs,
  );
  const skippedKeys = new Set(skipped.map((s) => s.key));
  // The tests must see the same world as in the mutation run, including the authorizations
  const runner = path.join(outputDir, 'coverage-run.mjs');
  await writeFile(runner, runnerModule(options.authorityCheck === true));

  const isReported = (file: string) =>
    file.endsWith('.abap') &&
    !file.endsWith('.testclasses.abap') &&
    sourceDirs.some((dir) => file.startsWith(dir + path.sep));
  const modules = await mappedModules(outputDir, isReported, await frameLines(sourceDirs, options.version));

  // Every executable line is listed, also when no test reaches it
  const counts = new Map<string, Map<number, number>>();
  for (const module of modules) {
    for (const { file, line } of module.points) {
      const lines = counts.get(file) ?? new Map<number, number>();
      lines.set(line, 0);
      counts.set(file, lines);
    }
  }

  const failedRuns: { object: string; output: string }[] = [];
  for (const object of await testedObjects(sourceDirs, skippedKeys)) {
    const runDir = path.join(v8Dir, object.replaceAll('/', '#'));
    const run = await runNode(
      runner,
      ['--keep-going', ...(options.skipCritical === true ? ['--skip-critical'] : []), '--filter', `${object}: `],
      outputDir,
      {
        NODE_V8_COVERAGE: runDir,
      },
    );
    if (run.code !== 0) {
      failedRuns.push({ object, output: tail(run.output) });
    }
    const scripts = await v8Scripts(runDir);
    for (const module of modules) {
      const script = scripts.get(module.url);
      if (script === undefined) {
        continue;
      }
      const ranges = script.functions.flatMap((f) => f.ranges);
      const max = new Map<string, Map<number, number>>();
      for (const { offset, file, line } of module.points) {
        const lines = max.get(file) ?? new Map<number, number>();
        lines.set(line, Math.max(lines.get(line) ?? 0, countAt(ranges, offset)));
        max.set(file, lines);
      }
      for (const [file, lines] of max) {
        const total = counts.get(file)!;
        for (const [line, count] of lines) {
          total.set(line, total.get(line)! + count);
        }
      }
    }
  }

  const files = [...counts]
    .map(([file, lines]) => ({
      file: path.relative(projectDir, file).split(path.sep).join('/'),
      lines: new Map([...lines].sort(([a], [b]) => a - b)),
    }))
    .sort((a, b) => a.file.localeCompare(b.file));
  await mkdir(path.dirname(reportFile), { recursive: true });
  await writeFile(reportFile, toLcov(files));
  if (htmlDir === undefined) {
    return { reportFile, files, failedRuns, skipped };
  }
  await writeHtmlReport(htmlDir, projectDir, files);
  return { reportFile, htmlDir, files, failedRuns, skipped };
}

/** Throws if the folder of the HTML report, which is deleted first, has contents that are not such a report. */
export function checkHtmlDir(htmlDir: string): void {
  if (existsSync(htmlDir) && readdirSync(htmlDir).length > 0 && !existsSync(path.join(htmlDir, 'prettify.js'))) {
    throw new Error(
      `The folder ${htmlDir} for the HTML report has other contents, which would be deleted. Nothing was deleted. ` +
        'Write the LCOV file to another folder (--output) or leave the HTML report out (--no-html).',
    );
  }
}

/**
 * The line coverage as Istanbul's HTML report (the one of nyc and Vitest): a page per folder and per file with the
 * ABAP source, executed lines green, lines not run red. Each executable line becomes one statement.
 */
export async function writeHtmlReport(
  htmlDir: string,
  projectDir: string,
  files: readonly FileLineCoverage[],
): Promise<void> {
  const coverageMap = libCoverage.createCoverageMap({});
  for (const { file, lines } of files) {
    const absolute = path.resolve(projectDir, file);
    const source = (await readFile(absolute, 'utf8')).split(/\r?\n/);
    const statementMap: Record<string, libCoverage.Range> = {};
    const s: Record<string, number> = {};
    [...lines].forEach(([line, count], index) => {
      statementMap[String(index)] = {
        start: { line, column: 0 },
        end: { line, column: Math.max(source[line - 1]?.length ?? 0, 1) },
      };
      s[String(index)] = count;
    });
    coverageMap.addFileCoverage({ path: absolute, statementMap, s, fnMap: {}, f: {}, branchMap: {}, b: {} });
  }
  await rm(htmlDir, { recursive: true, force: true });
  const context = libReport.createContext({ dir: htmlDir, coverageMap, defaultSummarizer: 'nested' });
  reports.create('html', { subdir: '', skipEmpty: false }).execute(context);
}

/**
 * The start script of a coverage test run: loads runtime, setup and all classes (`init.mjs`), restricts the authority
 * test double of open-abap to no authorizations if `authorityCheck` is on, as the TestRunner `abap-unit` does (KI-5),
 * then runs the generated unit test runner `index.mjs` with the same arguments.
 */
function runnerModule(authorityCheck: boolean): string {
  return [
    '// Generated by stryker-abap coverage',
    "await import('./init.mjs');",
    ...(authorityCheck
      ? [
          'const auth = globalThis.abap.Classes.CL_AUNIT_AUTHORITY_CHECK;',
          "if (auth === undefined) throw new Error('abap.authorityCheck needs CL_AUNIT_AUTHORITY_CHECK of open-abap');",
          'const controller = await auth.get_controller({});',
          'const objectSet = await auth.create_auth_object_set({});',
          'await controller.get().if_aunit_auth_check_controller$restrict_authorizations_to({ auth_objset: objectSet });',
        ]
      : []),
    "await import('./index.mjs');",
    '',
  ].join('\n');
}

/** LCOV: one record per file with `DA:<line>,<count>`, `LF` (lines found) and `LH` (lines hit). */
export function toLcov(files: readonly FileLineCoverage[]): string {
  return files
    .map((f) => {
      const lines = [...f.lines];
      return [
        'TN:',
        `SF:${f.file}`,
        ...lines.map(([line, count]) => `DA:${String(line)},${String(count)}`),
        `LF:${String(lines.length)}`,
        `LH:${String(lines.filter(([, count]) => count > 0).length)}`,
        'end_of_record',
      ].join('\n');
    })
    .join('\n')
    .concat(files.length > 0 ? '\n' : '');
}

/**
 * How often V8 ran the code at an offset: the count of the innermost range that contains it (block coverage nests
 * the ranges of a function in its first range).
 */
export function countAt(ranges: readonly V8Range[], offset: number): number {
  let best: V8Range | undefined;
  for (const range of ranges) {
    if (
      range.startOffset <= offset &&
      offset < range.endOffset &&
      (best === undefined || range.endOffset - range.startOffset <= best.endOffset - best.startOffset)
    ) {
      best = range;
    }
  }
  return best?.count ?? 0;
}

/**
 * Per absolute file, the lines on which only frame statements start ({@link isFrameStatement}), from abaplint's parse
 * of the source folders.
 */
async function frameLines(sourceDirs: readonly string[], version?: AbapVersion): Promise<Map<string, Set<number>>> {
  const files: AbapSourceFile[] = [];
  for (const dir of sourceDirs) {
    for (const file of await loadAbapGitFiles(dir)) {
      files.push({ path: path.join(dir, file.path), content: file.content });
    }
  }
  const kinds = new Map<string, Map<number, boolean>>();
  for (const statement of AbapProject.fromFiles(files, version === undefined ? {} : { version }).statements()) {
    const lines = kinds.get(statement.file) ?? new Map<number, boolean>();
    const line = statement.range.start.line;
    lines.set(line, (lines.get(line) ?? true) && isFrameStatement(statement.type));
    kinds.set(statement.file, lines);
  }
  return new Map(
    [...kinds].map(([file, lines]) => [file, new Set([...lines].filter(([, frame]) => frame).map(([line]) => line))]),
  );
}

/** Patterns for the files the filters of the project leave out. */
async function excludedFiles(sourceDirs: readonly string[], config: ProjectTranspileConfig): Promise<string[]> {
  const files = await Promise.all(
    sourceDirs.map(async (dir) => (await loadAbapGitFiles(dir)).map((file) => path.join(dir, file.path))),
  );
  return files
    .flat()
    .filter((file) => !config.isIncluded(file))
    .map((file) => `^${escapeRegExp(file.split(path.sep).join('/'))}$`);
}

/** The transpiled objects of the source folders that have ABAP Unit tests (a `.testclasses.abap` file). */
async function testedObjects(sourceDirs: readonly string[], skipped: ReadonlySet<string>): Promise<string[]> {
  const objects = new Set<string>();
  for (const dir of sourceDirs) {
    for (const file of await loadAbapGitFiles(dir)) {
      if (file.path.endsWith('.testclasses.abap') && !skipped.has(objectKeyOf(file.path))) {
        objects.add(objectNameOf(file.path));
      }
    }
  }
  return [...objects].sort();
}

/** The transpiled modules whose source map points into reported files, with the mapped offsets. */
async function mappedModules(
  outputDir: string,
  isReported: (file: string) => boolean,
  frames: ReadonlyMap<string, ReadonlySet<number>>,
): Promise<MappedModule[]> {
  const modules: MappedModule[] = [];
  const entries = await readdir(outputDir, { withFileTypes: true, recursive: true });
  for (const entry of entries.filter((e) => e.isFile() && e.name.endsWith('.mjs.map'))) {
    const mapFile = path.join(entry.parentPath, entry.name);
    const jsFile = mapFile.slice(0, -'.map'.length);
    const map = JSON.parse(await readFile(mapFile, 'utf8')) as { sources: string[]; mappings: string };
    const sources = map.sources.map((s) => path.resolve(path.dirname(jsFile), s));
    if (!sources.some(isReported) || !existsSync(jsFile)) {
      continue;
    }
    const code = await readFile(jsFile, 'utf8');
    const lineStarts = [0];
    for (let i = 0; i < code.length; i++) {
      if (code[i] === '\n') {
        lineStarts.push(i + 1);
      }
    }
    const points: { offset: number; file: string; line: number }[] = [];
    for (const m of decodeMappings(map.mappings)) {
      const file = sources[m.source];
      const start = lineStarts[m.generatedLine];
      if (
        file !== undefined &&
        start !== undefined &&
        isReported(file) &&
        frames.get(file)?.has(m.sourceLine + 1) !== true
      ) {
        points.push({ offset: start + m.generatedColumn, file, line: m.sourceLine + 1 });
      }
    }
    modules.push({ url: pathToFileURL(jsFile).href, points });
  }
  return modules;
}

/** The scripts of all V8 coverage files of one process, by URL. */
async function v8Scripts(dir: string): Promise<Map<string, V8Script>> {
  const scripts = new Map<string, V8Script>();
  if (!existsSync(dir)) {
    return scripts;
  }
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.json'))) {
    const { result } = JSON.parse(await readFile(path.join(dir, file), 'utf8')) as { result: V8Script[] };
    for (const script of result) {
      scripts.set(script.url, script);
    }
  }
  return scripts;
}
