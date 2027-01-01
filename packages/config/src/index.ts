// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAPPING_FILE, type AbapVersion, type MutantMapping, type MutatorFilterOptions } from '@abap/stryker-engine';
import type {
  DownportOptions,
  OpenAbapOptions,
  PrepareOptions,
  SkippedTest,
  TranspileSetup,
} from '@abap/stryker-pipeline';
import type { StrykerOptions } from '@stryker-mutator/api/core';
import { validateAbapOptions } from './validate.js';

export { validateAbapOptions } from './validate.js';

/** ABAP options of the Stryker config (`abap: { … }`). */
export interface AbapOptions {
  /** Folders with the ABAP sources in abapGit format; default `['src']` */
  readonly sourceDirs?: readonly string[];
  /** ABAP folders the code needs but which are not mutated: Z objects of other packages, DDIC stubs */
  readonly dependencyDirs?: readonly string[];
  /** Folder for schemata, transpiled code, mapping and caches; default `.stryker-abap` */
  readonly workDir?: string;
  /** Mutators and operators (`include`/`exclude`, group or `Group.Operator`) */
  readonly mutators?: MutatorFilterOptions;
  /** ABAP version of the sources, e.g. `v758` or `Cloud`; default `v757` */
  readonly version?: AbapVersion;
  /** Downport to an older ABAP version before transpiling; default off */
  readonly downport?: boolean | DownportOptions;
  /** The project's `abap_transpile.json`: its file filters, skipped tests, setup and transpiler options apply */
  readonly transpileConfig?: string;
  /** Unit tests that do not run, e.g. because they fail on Node.js without mutants */
  readonly skipTests?: readonly SkippedTest[];
  /** Leave out test classes with `RISK LEVEL CRITICAL`; default `false` */
  readonly skipCritical?: boolean;
  /** Module the test run calls first, e.g. to connect a database for Open SQL */
  readonly setup?: TranspileSetup;
  /** open-abap: default cloned from GitHub on the first run; `{ dir }` for an own checkout; `false` without */
  readonly openAbap?: OpenAbapOptions | false;
  /** Check authorizations: `AUTHORITY-CHECK` fails unless granted; default `false` (everything allowed) */
  readonly authorityCheck?: boolean;
  /** Files with declarative rules (`stryker-abap.rules.json`), relative to the project */
  readonly customRules?: readonly string[];
  /** Globs of modules with own mutators (`defineAbapMutator`), relative to the project */
  readonly mutatorPlugins?: readonly string[];
  /** Reuse the last prepare when sources, config and versions are unchanged; default `true` */
  readonly cache?: boolean;
}

/** What users write: Stryker's options, `mutate` with ABAP globs, plus `abap`. */
export interface AbapStrykerConfig extends Partial<StrykerOptions> {
  /** Globs of the ABAP files to mutate, e.g. `['src/**\/*.clas.abap']`; default: all files of `abap.sourceDirs` */
  mutate?: string[];
  abap?: AbapOptions;
}

/** The Stryker config `defineAbapConfig` returns; `abap` keeps the resolved ABAP options for `stryker-abap`. */
export interface ResolvedAbapStrykerConfig extends Partial<StrykerOptions> {
  readonly abap: ResolvedAbapOptions;
}

export interface ResolvedAbapOptions extends AbapOptions {
  readonly sourceDirs: readonly string[];
  readonly workDir: string;
  /** ABAP globs from `mutate`; `undefined` = all files */
  readonly mutate?: readonly string[];
  readonly mutators: MutatorFilterOptions;
}

export const DEFAULT_WORK_DIR = '.stryker-abap';

/**
 * Stryker's JS mutators except `BooleanLiteral` (`@stryker-mutator/instrumenter` 10.1.1): Stryker gets them as
 * `excludedMutations`, so only the switch literals `true` → `false` are mutated.
 */
export const STRYKER_JS_MUTATORS_EXCEPT_BOOLEAN_LITERAL: readonly string[] = [
  'ArithmeticOperator',
  'ArrayDeclaration',
  'ArrowFunction',
  'AssignmentOperator',
  'BlockStatement',
  'CallExpression',
  'ConditionalExpression',
  'EqualityOperator',
  'LogicalOperator',
  'MethodExpression',
  'ObjectLiteral',
  'OptionalChaining',
  'Regex',
  'StringLiteral',
  'UnaryOperator',
  'UpdateOperator',
];

/**
 * Reporters unless the config names its own: the ABAP versions of Stryker's defaults (`clear-text`, `progress`,
 * `html`), plus `abap-json`, which `stryker-abap explain` reads for status and tests. Stryker's `clear-text`, `html`
 * and `json` report the transpiled JavaScript.
 */
export const DEFAULT_REPORTERS: readonly string[] = ['abap-clear-text', 'progress', 'abap-html', 'abap-json'];

/**
 * Turns an ABAP mutation testing config into a Stryker config:
 * - `mutate` (ABAP globs) and `mutator.excludedMutations` (ABAP groups and operators) go to the engine. Stryker
 *   mutates the transpiled files with switch points (from `mapping.json`) and only `BooleanLiteral`; the user's
 *   exclusions never reach Stryker, where `BooleanLiteral` or `StringLiteral` would remove every switch point.
 * - Adds the plugins (`abap-markers`, `abap-unit`) to Stryker's own and sets the TestRunner `abap-unit`.
 * - Coverage per test and the ABAP reporters {@link DEFAULT_REPORTERS}, unless set otherwise.
 * - Checks the `abap` options and throws with all problems at once (Stryker's message style).
 *
 * Run `stryker-abap run`, or `stryker-abap prepare` before `stryker run`.
 */
export function defineAbapConfig(config: AbapStrykerConfig = {}): ResolvedAbapStrykerConfig {
  const { mutate, abap = {}, ...stryker } = config;
  const errors = validateAbapOptions(abap);
  if (errors.length > 0) {
    throw new Error(`Invalid stryker-abap config:\n${errors.map((e) => `  ${e}`).join('\n')}`);
  }
  const workDir = abap.workDir ?? DEFAULT_WORK_DIR;
  const userExclusions = stryker.mutator?.excludedMutations ?? [];
  const resolved: ResolvedAbapOptions = {
    ...abap,
    sourceDirs: abap.sourceDirs ?? ['src'],
    workDir,
    ...(mutate === undefined ? {} : { mutate }),
    mutators: {
      ...abap.mutators,
      exclude: [...(abap.mutators?.exclude ?? []), ...userExclusions],
    },
  };
  return {
    coverageAnalysis: 'perTest',
    testRunner: 'abap-unit',
    reporters: [...DEFAULT_REPORTERS],
    ...stryker,
    mutate: switchPointFiles(workDir),
    plugins: [...(stryker.plugins ?? ['@stryker-mutator/*']), PLUGIN_PATH],
    ignorers: [...new Set([...(stryker.ignorers ?? []), 'abap-markers'])],
    ignorePatterns: [...(stryker.ignorePatterns ?? []), `${workDir}/cache`, `${workDir}/abap`, `${workDir}/coverage`],
    // No `plugins: null` here: Stryker's deepMerge of config file and CLI options fails on null in both
    mutator: {
      ...stryker.mutator,
      excludedMutations: [...STRYKER_JS_MUTATORS_EXCEPT_BOOLEAN_LITERAL],
    } as StrykerOptions['mutator'],
    abapUnit: {
      outDir: workDir,
      ...(abap.authorityCheck === undefined ? {} : { authorityCheck: abap.authorityCheck }),
    },
    abap: resolved,
  };
}

/**
 * Whether the config comes from {@link defineAbapConfig}, also if it was changed or copied afterwards. A hand-written
 * config can set `testRunner` or `abap.workDir` and still needs to be resolved and checked. Decided by Stryker's JS
 * mutators in `mutator.excludedMutations`: resolving such a config again would switch off the ABAP mutators of the same
 * names and take the transpiled files in `mutate` for ABAP globs.
 */
export function isResolvedAbapConfig(config: object): config is ResolvedAbapStrykerConfig {
  const { abap, mutator } = config as {
    abap?: { workDir?: unknown; sourceDirs?: unknown };
    mutator?: { excludedMutations?: unknown };
  };
  const excluded = mutator?.excludedMutations;
  return (
    typeof abap?.workDir === 'string' &&
    Array.isArray(abap.sourceDirs) &&
    Array.isArray(excluded) &&
    STRYKER_JS_MUTATORS_EXCEPT_BOOLEAN_LITERAL.every((name) => excluded.includes(name))
  );
}

/** Absolute path of `@abap/stryker-plugin`: users install `@abap/stryker-cli`, the plugin comes as its dependency. */
const PLUGIN_PATH = fileURLToPath(import.meta.resolve('@abap/stryker-plugin'));

/**
 * The transpiled files with switch points, from `mapping.json` of the last `stryker-abap prepare`. Before the first
 * prepare there are none; `stryker-abap run` prepares first and then passes the list to Stryker itself.
 */
export function switchPointFiles(workDir: string, projectDir = process.cwd()): string[] {
  const file = path.resolve(projectDir, workDir, MAPPING_FILE);
  if (!existsSync(file)) {
    return [];
  }
  const mapping = JSON.parse(readFileSync(file, 'utf8')) as MutantMapping;
  return [...new Set(mapping.mutants.map((m) => path.posix.join(workDir, m.js.file)))].sort();
}

/** The options of `prepare()` for a resolved config. */
export function prepareOptionsOf(abap: ResolvedAbapOptions, projectDir = process.cwd()): PrepareOptions {
  return {
    projectDir,
    sourceDirs: abap.sourceDirs,
    outDir: abap.workDir,
    mutators: abap.mutators,
    ...(abap.mutate === undefined ? {} : { mutate: abap.mutate }),
    ...(abap.dependencyDirs === undefined ? {} : { dependencyDirs: abap.dependencyDirs }),
    ...(abap.version === undefined ? {} : { version: abap.version }),
    ...(abap.downport === undefined ? {} : { downport: abap.downport }),
    ...(abap.transpileConfig === undefined ? {} : { transpileConfig: abap.transpileConfig }),
    ...(abap.skipTests === undefined ? {} : { skipTests: abap.skipTests }),
    ...(abap.skipCritical === undefined ? {} : { skipCritical: abap.skipCritical }),
    ...(abap.setup === undefined ? {} : { setup: abap.setup }),
    ...(abap.openAbap === undefined ? {} : { openAbap: abap.openAbap }),
    ...(abap.customRules === undefined ? {} : { customRules: abap.customRules }),
    ...(abap.mutatorPlugins === undefined ? {} : { mutatorPlugins: abap.mutatorPlugins }),
    ...(abap.cache === undefined ? {} : { cache: abap.cache }),
  };
}
