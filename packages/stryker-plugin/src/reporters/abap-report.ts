// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import path from 'node:path';
import {
  testIdOf,
  type MappedCompileError,
  type MappedIgnored,
  type MappedMutant,
  type MappedSwitchMutant,
  type MutantMapping,
  type TestList,
} from '@abap/stryker-engine';
import type { schema } from '@stryker-mutator/api/core';

/** What the remapping needs besides Stryker's report: the files `stryker-abap prepare` wrote. */
export interface AbapReportInput {
  readonly mapping: MutantMapping;
  readonly testList: TestList;
  /** Output folder of prepare (`mapping.json`, `output/`), absolute or relative to `projectRoot` */
  readonly outDir: string;
  /** Folder Stryker's report paths are relative to: the project */
  readonly projectRoot: string;
  /** Reads an ABAP source by its path relative to the project */
  readonly readSource: (file: string) => string;
}

/** `language` of the ABAP files in the report; mutation-testing-elements shows it as plain text. */
export const ABAP_LANGUAGE = 'abap';

/** The only JS mutator Stryker applies to the transpiled code: `true` → `false` at the switch points. */
const SWITCH_MUTATOR = 'BooleanLiteral';

/** Test file key for tests without a known ABAP source, as the report schema allows. */
const UNKNOWN_TEST_FILE = '';

/**
 * Maps Stryker's report of the transpiled code back to ABAP:
 * - Each switch literal (`true /*stryker-abap:<id>*\/`) becomes its ABAP mutant: file, position, `mutatorName`
 *   (`Group.Operator`, as in `abap.mutators.exclude`), `replacement` and `description` (`Group.Operator in CodeUnit`) from `mapping.json`. Status, reason,
 *   coverage, killing tests and duration stay as Stryker measured them; the mutant ID is the ABAP mutant ID.
 * - Literals Stryker ignored because they are no switch points (Ignore plugin `abap-markers`) are left out.
 * - Mutants that could not be built into the schemata are added with status `CompileError`, mutants covered by a
 *   `Stryker disable` comment with status `Ignored` and the reason of the comment.
 * - Test files are the ABAP sources of the test classes; tests keep Stryker's IDs, so `killedBy` and `coveredBy` hold.
 *
 * Throws when the report and the mapping do not belong together (switch point without result or result without
 * switch point), e.g. after a `stryker-abap prepare` without a new Stryker run.
 */
export function toAbapReport(report: schema.MutationTestResult, input: AbapReportInput): schema.MutationTestResult {
  const outDir = path.resolve(input.projectRoot, input.outDir);
  const byLocation = new Map<string, MappedSwitchMutant>();
  for (const mutant of input.mapping.mutants) {
    // mapping.json counts JS columns from 0, the report from 1
    byLocation.set(locationKey(path.resolve(outDir, mutant.js.file), mutant.js.line, mutant.js.column + 1), mutant);
  }

  const files = new Map<string, schema.MutantResult[]>();
  const add = (file: string, result: schema.MutantResult): void => {
    const list = files.get(file) ?? [];
    list.push(result);
    files.set(file, list);
  };
  const unknown: string[] = [];
  for (const [jsFile, fileResult] of Object.entries(report.files)) {
    const absolute = path.resolve(input.projectRoot, jsFile);
    for (const result of fileResult.mutants) {
      const key = locationKey(absolute, result.location.start.line, result.location.start.column);
      // Other JS mutators find the same literal (`true` as a condition); only BooleanLiteral is a switch point
      const mutant = result.mutatorName === SWITCH_MUTATOR ? byLocation.get(key) : undefined;
      if (mutant === undefined) {
        if (result.status !== 'Ignored') {
          unknown.push(`${jsFile}:${result.location.start.line}:${result.location.start.column} (${result.status})`);
        }
        continue;
      }
      byLocation.delete(key);
      add(mutant.file, abapResult(mutant, result));
    }
  }
  if (unknown.length > 0 || byLocation.size > 0) {
    const missing = [...byLocation.values()].map((m) => `${m.id} (${m.js.file}:${m.js.line}:${m.js.column + 1})`);
    throw new Error(
      `The Stryker report does not match ${path.join(outDir, 'mapping.json')}: ${unknown.length} results without a ` +
        `switch point (${unknown.slice(0, 5).join(', ')}), ${missing.length} switch points without a result ` +
        `(${missing.slice(0, 5).join(', ')}). Run stryker-abap run, or stryker-abap prepare and then stryker run.`,
    );
  }
  for (const error of input.mapping.compileErrors) {
    add(error.file, compileErrorResult(error));
  }
  for (const ignored of input.mapping.ignored) {
    add(ignored.file, ignoredResult(ignored));
  }

  const result: schema.MutationTestResult = {
    ...report,
    files: Object.fromEntries(
      [...files.keys()].sort().map((file): [string, schema.FileResult] => [
        file,
        {
          language: ABAP_LANGUAGE,
          source: input.readSource(file),
          mutants: files.get(file)!.sort(byPosition),
        },
      ]),
    ),
  };
  const testFiles = abapTestFiles(report.testFiles, input);
  if (testFiles === undefined) {
    delete result.testFiles;
  } else {
    result.testFiles = testFiles;
  }
  return result;
}

function abapResult(mutant: MappedMutant, result: schema.MutantResult): schema.MutantResult {
  return {
    ...result,
    id: mutant.id,
    mutatorName: mutatorNameOf(mutant),
    description: descriptionOf(mutant),
    replacement: mutant.replacement,
    location: mutant.range,
  };
}

function compileErrorResult(error: MappedCompileError): schema.MutantResult {
  return {
    id: error.id,
    mutatorName: mutatorNameOf(error),
    description: descriptionOf(error),
    replacement: error.replacement,
    location: error.range,
    status: 'CompileError',
    statusReason: error.reason,
  };
}

/** A mutant a `Stryker disable` comment covers: status `Ignored`, the reason of the comment as `statusReason`. */
function ignoredResult(ignored: MappedIgnored): schema.MutantResult {
  return {
    id: ignored.id,
    mutatorName: mutatorNameOf(ignored),
    description: descriptionOf(ignored),
    replacement: ignored.replacement,
    location: ignored.range,
    status: 'Ignored',
    statusReason: ignored.reason,
  };
}

/** `EqualityOperator.LessThanBoundary`: the name `abap.mutators.include`/`exclude` take, so a report entry can be copied there. */
export function mutatorNameOf(mutant: Pick<MappedMutant, 'mutatorName' | 'operator'>): string {
  return `${mutant.mutatorName}.${mutant.operator}`;
}

/** `EqualityOperator.LessThanBoundary in ZCL_X=>RUN` */
export function descriptionOf(mutant: Pick<MappedMutant, 'mutatorName' | 'operator' | 'codeUnit'>): string {
  return `${mutatorNameOf(mutant)} in ${mutant.codeUnit}`;
}

/**
 * The ABAP test files: each test (by its name, the runner's test ID) goes to the ABAP file of its test class, at the position of
 * its method. Tests without a known source stay under the empty file name, as the schema allows.
 */
function abapTestFiles(
  testFiles: schema.TestFileDefinitionDictionary | undefined,
  input: AbapReportInput,
): schema.TestFileDefinitionDictionary | undefined {
  if (testFiles === undefined) {
    return undefined;
  }
  const sources = new Map<string, { readonly file: string; readonly start?: schema.Position }>();
  for (const testClass of input.testList.classes) {
    for (const method of testClass.methods) {
      if (testClass.source !== undefined) {
        const start = testClass.source.methods[method];
        sources.set(testIdOf(testClass, method), {
          file: testClass.source.file,
          ...(start === undefined ? {} : { start }),
        });
      }
    }
  }
  const tests = new Map<string, schema.TestDefinition[]>();
  for (const definition of Object.values(testFiles).flatMap((f) => f.tests)) {
    // Stryker numbers the tests in the report; the name is the runner's test ID (`OBJECT: class->method`)
    const source = sources.get(definition.name);
    const file = source?.file ?? UNKNOWN_TEST_FILE;
    const test: schema.TestDefinition = { id: definition.id, name: definition.name };
    if (source?.start !== undefined) {
      test.location = { start: source.start };
    }
    tests.set(file, [...(tests.get(file) ?? []), test]);
  }
  return Object.fromEntries(
    [...tests.keys()]
      .sort()
      .map((file): [string, schema.TestFile] => [
        file,
        file === UNKNOWN_TEST_FILE
          ? { tests: tests.get(file)! }
          : { source: input.readSource(file), tests: tests.get(file)! },
      ]),
  );
}

function locationKey(file: string, line: number, column: number): string {
  return `${file}:${line}:${column}`;
}

function byPosition(a: schema.MutantResult, b: schema.MutantResult): number {
  return (
    a.location.start.line - b.location.start.line ||
    a.location.start.column - b.location.start.column ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}
