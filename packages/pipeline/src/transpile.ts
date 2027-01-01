// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { runNode, tail } from './run-node.js';
import { linkRuntime } from './runtime-version.js';
import type { SkippedTest } from './transpile-config.js';

const require = createRequire(import.meta.url);

/** A function the generated test runner calls before the tests, e.g. to connect a database for Open SQL. */
export interface TranspileSetup {
  /** Absolute path of the ES module */
  readonly filename: string;
  /** Name of the exported function */
  readonly preFunction: string;
}

export interface TranspileOptions {
  /** Absolute folders with the ABAP input */
  readonly inputDirs: readonly string[];
  /** Absolute output folder */
  readonly outputDir: string;
  /** Where to write `abap_transpile.json` */
  readonly configFile: string;
  readonly setup?: TranspileSetup;
  /** Further options of the transpiler, e.g. `unknownTypes` */
  readonly options?: Readonly<Record<string, unknown>>;
  /** Unit tests to leave out */
  readonly skip?: readonly SkippedTest[];
  /** Regular expressions (case ignored) of the input files to leave out, matched against the path with `/` */
  readonly exclude?: readonly string[];
}

/** A syntax error or unknown type that stops the transpiler. */
export interface TranspileIssue {
  /** File name without folder */
  readonly file: string;
  readonly line: number;
  /** abaplint rule and message */
  readonly message: string;
  /** ID of the mutant that causes it, where already known */
  readonly mutant?: string;
}

export class TranspileError extends Error {
  override readonly name = 'TranspileError';

  constructor(
    message: string,
    /** The issues the transpiler names; empty if it failed for another reason */
    readonly issues: readonly TranspileIssue[],
  ) {
    super(message);
  }
}

/** Path of the transpiler CLI script this package uses. */
export function transpilerCli(): string {
  return require.resolve('@abaplint/transpiler-cli/abap_transpile');
}

/**
 * Transpiles ABAP to JavaScript with `@abaplint/transpiler-cli`, including the unit test runner (`index.mjs`).
 * The result runs in any project ({@link linkRuntime}).
 */
export async function transpile(options: TranspileOptions): Promise<void> {
  const posix = (p: string) => p.split(path.sep).join('/');
  const config = {
    input_folder: options.inputDirs.map(posix),
    input_filter: [],
    exclude_filter: options.exclude ?? [],
    output_folder: posix(options.outputDir),
    write_unit_tests: true,
    write_source_map: true,
    options: {
      ...options.options,
      ignoreSyntaxCheck: false,
      addFilenames: true,
      addCommonJS: true,
      skip: options.skip ?? [],
      ...(options.setup === undefined
        ? {}
        : {
            setup: {
              // The generated index.mjs imports the setup module relative to the output folder
              filename: posix(path.relative(options.outputDir, options.setup.filename)),
              preFunction: options.setup.preFunction,
            },
          }),
    },
  };
  await writeFile(options.configFile, JSON.stringify(config, null, 2) + '\n');
  const run = await runNode(transpilerCli(), [options.configFile], path.dirname(options.configFile));
  if (run.code !== 0) {
    throw new TranspileError(
      `Transpiling failed (exit code ${String(run.code)}):\n${tail(run.output)}`,
      transpileIssues(run.output),
    );
  }
  await linkRuntime(options.outputDir);
}

/** The issues in the output of the transpiler: `[Error: ]<rule>, <message>, <file>:<line>`, one per line. */
export function transpileIssues(output: string): TranspileIssue[] {
  return output.split('\n').flatMap((text) => {
    // The parts of the file name exclude the dot, so that long lines do not cause excessive backtracking
    const issue = /^(?:Error: )?([a-z][a-z0-9_]*), (.*), ([^\s,:.]+(?:\.[^\s,:.]+)+):(\d+)$/.exec(text.trim());
    if (issue === null) {
      return [];
    }
    const [, rule, message, file, line] = issue;
    return [{ file: file!, line: Number(line), message: `${rule!}: ${message!}` }];
  });
}

/** An object left out of the build because it cannot be transpiled. */
export interface SkippedObject {
  /** `<name>.<type>` as in the abapGit file names, lower case, e.g. `zcl_x.clas` */
  readonly key: string;
  readonly reason: string;
}

/** `src/ZCL_X.clas.testclasses.abap` → `zcl_x.clas`: the object an abapGit file belongs to. */
export function objectKeyOf(file: string): string {
  return path.posix.basename(file).toLowerCase().split('.').slice(0, 2).join('.');
}

/** `zcl_x.clas` → `CLAS ZCL_X`, for messages. */
export function objectLabel(key: string): string {
  const [name = '', type = ''] = key.replaceAll('#', '/').toUpperCase().split('.');
  return `${type} ${name}`;
}

/**
 * {@link transpile}, but an object of `ownDirs` with an unresolved class, type or other syntax error is left out
 * instead of stopping the build. Repeats until the rest transpiles, because objects that use a left-out one fail next.
 * Errors in other folders (dependencies, open-abap) and in the objects `keep` still throw. `repair` can change the ABAP
 * sources first and returns the issues this solves. `check` finds errors in the transpiled code, handled the same way.
 * An object that several folders have is taken from `ownDirs` or the first other folder only.
 */
export async function transpileSkippingBroken(
  options: TranspileOptions,
  ownDirs: readonly string[],
  keep: readonly string[] = [],
  repair: (issues: readonly TranspileIssue[]) => Promise<ReadonlySet<TranspileIssue>> = () =>
    Promise.resolve(new Set()),
  check: () => Promise<readonly TranspileIssue[]> = () => Promise.resolve([]),
): Promise<SkippedObject[]> {
  const own = new Set<string>();
  for (const dir of ownDirs) {
    for (const file of await filesIn(dir)) {
      own.add(objectKeyOf(file));
    }
  }
  const exclude = [...(options.exclude ?? []), ...(await duplicates(options, ownDirs))];
  const skipped = new Map<string, string>();
  for (;;) {
    const broken = ownDirs.flatMap((dir) => [...skipped.keys()].map((key) => objectPattern(dir, key)));
    try {
      await transpile({ ...options, exclude: [...exclude, ...broken] });
      const invalid = await check();
      if (invalid.length === 0) {
        return [...skipped].map(([key, reason]) => ({ key, reason }));
      }
      // The next round may leave out objects, their files must not stay
      await rm(options.outputDir, { recursive: true, force: true });
      await mkdir(options.outputDir, { recursive: true });
      const places = invalid.map(({ file, line, message }) => `${message} (${file}:${String(line)})`);
      throw new TranspileError(`The transpiled code is no valid JavaScript: ${summary(places)}`, invalid);
    } catch (error) {
      const issues = error instanceof TranspileError ? error.issues : [];
      const isSkippable = (issue: TranspileIssue) => {
        const key = objectKeyOf(issue.file);
        return own.has(key) && !skipped.has(key) && !keep.includes(key);
      };
      if (issues.length === 0 || !issues.every(isSkippable)) {
        if (skipped.size > 0 && error instanceof Error) {
          error.message += `\nLeft out before because of errors: ${[...skipped].map(([key, reason]) => `${objectLabel(key)} (${reason})`).join('; ')}`;
        }
        throw error;
      }
      const repaired = await repair(issues);
      const reasons = new Map<string, string[]>();
      for (const { file, line, message } of issues.filter((issue) => !repaired.has(issue))) {
        const key = objectKeyOf(file);
        reasons.set(key, [...(reasons.get(key) ?? []), `${message} (${file}:${String(line)})`]);
      }
      for (const [key, list] of reasons) {
        skipped.set(key, summary(list));
      }
    }
  }
}

/**
 * The files in a folder and its subfolders, relative to it, with `/`. Without the folders themselves: one named `abap`
 * is not the type group `abap.type.abap`, and one named `zcl_x` not the class.
 */
async function filesIn(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'));
}

/** Matches the files of an object in an input folder. */
function objectPattern(dir: string, key: string): string {
  return `^${escapeRegExp(dir.split(path.sep).join('/'))}/(.*/)?${escapeRegExp(key)}\\.[^/]*$`;
}

/**
 * Patterns for the objects an input folder has although an earlier one has them already, e.g. a class of open-abap the
 * project brings itself: the transpiler would merge the files of both. The own folders belong together and come first.
 */
async function duplicates(options: TranspileOptions, ownDirs: readonly string[]): Promise<string[]> {
  const excluded = (options.exclude ?? []).map((pattern) => new RegExp(pattern, 'i'));
  const keysOf = async (dir: string) => {
    const files = await filesIn(dir);
    const root = dir.split(path.sep).join('/');
    // The transpiler skips hidden folders, e.g. the cache with open-abap; another input folder in this one counts there
    const inside = options.inputDirs.filter((d) => d.startsWith(dir + path.sep)).map((d) => path.relative(dir, d));
    const isOwn = (file: string) =>
      !/(^|\/)\./.test(file) && !inside.some((d) => file.startsWith(`${d.split(path.sep).join('/')}/`));
    return new Set(files.filter((f) => isOwn(f) && !excluded.some((r) => r.test(`${root}/${f}`))).map(objectKeyOf));
  };
  const known = new Set((await Promise.all(ownDirs.map(keysOf))).flatMap((keys) => [...keys]));
  const patterns: string[] = [];
  for (const dir of options.inputDirs.filter((d) => !ownDirs.includes(d))) {
    for (const key of await keysOf(dir)) {
      if (known.has(key)) {
        patterns.push(objectPattern(dir, key));
      }
      known.add(key);
    }
  }
  return patterns;
}

export function escapeRegExp(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

/** The first three reasons and how many more there are. */
function summary(reasons: readonly string[]): string {
  const shown = reasons.slice(0, 3).join('; ');
  return reasons.length > 3 ? `${shown}; and ${String(reasons.length - 3)} more` : shown;
}
