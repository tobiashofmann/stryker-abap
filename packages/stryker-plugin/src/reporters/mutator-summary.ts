// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { schema } from '@stryker-mutator/api/core';
import { normalizeFileNames } from 'mutation-testing-metrics';

/**
 * Overview per mutator group and operator. The functions marked "runs in the browser" are also written into the HTML
 * report as they are (`Function.prototype.toString`): they use nothing from outside but each other, so the page
 * counts exactly as the console does.
 */

/** Counts of one mutator (`Group.Operator`) or one group. */
export interface MutatorCounts {
  /** `Group.Operator` for an operator, `Group` for a group */
  readonly name: string;
  readonly killed: number;
  readonly timeout: number;
  readonly survived: number;
  readonly noCoverage: number;
  readonly runtimeErrors: number;
  readonly compileErrors: number;
  readonly ignored: number;
  readonly total: number;
  /** Mutation score in percent as Stryker computes it (detected / valid); `NaN` without valid mutants */
  readonly mutationScore: number;
}

/** One mutator group with its total and its operators, sorted by name. */
export interface MutatorGroupSummary {
  readonly group: MutatorCounts;
  readonly operators: readonly MutatorCounts[];
}

/** What the overview needs of a mutant. */
export interface SummaryMutant {
  readonly id: string;
  readonly mutatorName: string;
  readonly status: schema.MutantStatus;
  /** File as mutation-testing-elements names it: without the directories all files share */
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly description?: string;
  /** IDs of the tests that cover or kill the mutant */
  readonly tests: readonly string[];
}

/** The data of the overview in the HTML report. */
export interface SummaryData {
  readonly mutants: readonly SummaryMutant[];
  /** Test file as mutation-testing-elements names it → IDs of its tests */
  readonly testFiles: Readonly<Record<string, readonly string[]>>;
  readonly thresholds: { readonly high: number; readonly low: number };
}

/**
 * The mutants and test files of the report, with file names as mutation-testing-elements shows them in its tree and
 * its URL (`#mutant/<folder>/<file>`, `#test/<file>`): without the directories all files share (`normalizeFileNames`).
 */
export function summaryData(report: schema.MutationTestResult): SummaryData {
  const mutants = Object.entries(normalizeFileNames(report.files)).flatMap(([file, result]) =>
    result.mutants.map((m): SummaryMutant => ({
      id: m.id,
      mutatorName: m.mutatorName,
      status: m.status,
      file,
      line: m.location.start.line,
      column: m.location.start.column,
      ...(m.description === undefined ? {} : { description: m.description }),
      tests: [...new Set([...(m.coveredBy ?? []), ...(m.killedBy ?? [])])],
    })),
  );
  const testFiles = Object.fromEntries(
    Object.entries(normalizeFileNames(report.testFiles ?? {})).map(([file, result]) => [
      file,
      result.tests.map((t) => t.id),
    ]),
  );
  const { high = 80, low = 60 } = report.thresholds;
  return { mutants, testFiles, thresholds: { high, low } };
}

/** The mutants of the report counted per mutator group and per `Group.Operator`, over all files. */
export function mutatorSummary(report: schema.MutationTestResult): MutatorGroupSummary[] {
  return summarize(summaryData(report).mutants);
}

/**
 * Runs in the browser. The view of mutation-testing-elements from the URL hash: `#mutant/src/zcl_x.clas.abap` →
 * `{ view: 'mutant', path: ['src', 'zcl_x.clas.abap'] }`; without a hash all mutants.
 */
export function viewOf(hash: string): { view: string; path: string[] } {
  const parts = hash
    .replace(/^#/, '')
    .split('/')
    .filter((p) => p !== '')
    .map((p) => decodeURIComponent(p));
  return { view: parts[0] ?? 'mutant', path: parts.slice(1) };
}

/**
 * Runs in the browser. The mutants of a view: in the mutant view those of the folder or file `path`, in the test view
 * those that the tests of the folder or test file `path` cover or kill; without a path all mutants (also those no
 * test covers).
 */
export function mutantsInView(data: SummaryData, view: string, path: readonly string[]): SummaryMutant[] {
  const prefix = path.join('/');
  if (prefix === '') {
    return [...data.mutants];
  }
  const inPath = (file: string): boolean => file === prefix || file.startsWith(prefix + '/');
  if (view !== 'test') {
    return data.mutants.filter((m) => inPath(m.file));
  }
  const tests = new Set(
    Object.entries(data.testFiles)
      .filter(([file]) => inPath(file))
      .flatMap(([, ids]) => ids),
  );
  return data.mutants.filter((m) => m.tests.some((t) => tests.has(t)));
}

/**
 * Runs in the browser. Counts per group (part of `mutatorName` before the first dot) and per operator, sorted by
 * name; only mutators with mutants. The score is Stryker's: (killed + timeout) / (killed + timeout + survived +
 * no coverage); errors, ignored and pending mutants do not count.
 */
export function summarize(mutants: readonly Pick<SummaryMutant, 'mutatorName' | 'status'>[]): MutatorGroupSummary[] {
  const count = (name: string, list: readonly Pick<SummaryMutant, 'status'>[]): MutatorCounts => {
    const n = (status: string): number => list.filter((m) => m.status === status).length;
    const killed = n('Killed');
    const timeout = n('Timeout');
    const survived = n('Survived');
    const noCoverage = n('NoCoverage');
    const valid = killed + timeout + survived + noCoverage;
    return {
      name,
      killed,
      timeout,
      survived,
      noCoverage,
      runtimeErrors: n('RuntimeError'),
      compileErrors: n('CompileError'),
      ignored: n('Ignored'),
      total: list.length,
      mutationScore: valid === 0 ? NaN : ((killed + timeout) / valid) * 100,
    };
  };
  const groupOf = (name: string): string => (name.includes('.') ? name.slice(0, name.indexOf('.')) : name);
  const byName = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  const groups = [...new Set(mutants.map((m) => groupOf(m.mutatorName)))].sort(byName);
  return groups.map((group) => {
    const inGroup = mutants.filter((m) => groupOf(m.mutatorName) === group);
    const operators = [...new Set(inGroup.map((m) => m.mutatorName))].sort(byName);
    return {
      group: count(group, inGroup),
      operators: operators.map((name) =>
        count(
          name,
          inGroup.filter((m) => m.mutatorName === name),
        ),
      ),
    };
  });
}

/**
 * Runs in the browser. The report with only the mutants of `mutator` (a group, or `Group.Operator`) and `statuses`
 * (all statuses when not given), and only the tests that cover or kill one of them; files and test files without
 * such mutants or tests are left out. Without coverage data (no mutant has `coveredBy`, e.g. `coverageAnalysis:
 * 'off'`) the test files stay as they are.
 */
export function filterReport(
  report: schema.MutationTestResult,
  mutator: string,
  statuses?: readonly string[],
): schema.MutationTestResult {
  const matches = (m: schema.MutantResult): boolean =>
    (mutator.includes('.') ? m.mutatorName === mutator : m.mutatorName.split('.')[0] === mutator) &&
    (statuses === undefined || statuses.includes(m.status));
  const files: schema.FileResultDictionary = {};
  const tests = new Set<string>();
  let coverage = false;
  for (const [name, file] of Object.entries(report.files)) {
    coverage ||= file.mutants.some((m) => m.coveredBy !== undefined);
    const mutants = file.mutants.filter(matches);
    for (const m of mutants) {
      for (const id of [...(m.coveredBy ?? []), ...(m.killedBy ?? [])]) {
        tests.add(id);
      }
    }
    if (mutants.length > 0) {
      files[name] = { ...file, mutants };
    }
  }
  if (report.testFiles === undefined || !coverage) {
    return { ...report, files };
  }
  const testFiles: schema.TestFileDefinitionDictionary = {};
  for (const [name, file] of Object.entries(report.testFiles)) {
    const kept = file.tests.filter((t) => tests.has(t.id));
    if (kept.length > 0) {
      testFiles[name] = { ...file, tests: kept };
    }
  }
  return { ...report, files, testFiles };
}

/**
 * Runs in the browser. The folders all file names share, as mutation-testing-elements leaves them out of its tree and
 * URLs (`determineCommonBasePath` of mutation-testing-metrics): `['src', 'sales']` for `src/sales/a.abap` and
 * `src/sales/b.abap`.
 */
export function commonFolders(fileNames: readonly string[]): string[] {
  const folders = fileNames.map((name) => name.split(/\/|\\/).slice(0, -1));
  if (folders.length === 0) {
    return [];
  }
  return folders.reduce((common, current) => {
    const length = common.findIndex((part, i) => part !== current[i]);
    return length === -1 ? common : common.slice(0, length);
  });
}
