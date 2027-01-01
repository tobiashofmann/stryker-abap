// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DEFAULT_JSON_FILE, sourceChange } from '@abap/stryker-plugin';
import type { schema } from '@stryker-mutator/api/core';

/** Statuses of mutants the tests did not detect. */
export const UNDETECTED: readonly schema.MutantStatus[] = ['Survived', 'NoCoverage'];

/** All statuses a mutant can have in the report. */
const STATUSES: readonly schema.MutantStatus[] = [
  'Killed',
  'Survived',
  'NoCoverage',
  'Timeout',
  'CompileError',
  'RuntimeError',
  'Ignored',
  'Pending',
];

/** A test that covers a mutant, with its place in the test class. */
export interface SurvivorTest {
  readonly id: string;
  /** `OBJECT: class->method` */
  readonly name: string;
  readonly file?: string;
  readonly line?: number;
}

/** An undetected mutant with what is needed to judge it without opening the report. */
export interface Survivor {
  readonly id: string;
  readonly status: schema.MutantStatus;
  /** `Group.Operator` */
  readonly mutator: string;
  /** Method, form or function module, e.g. `ZCL_X=>RUN` */
  readonly codeUnit?: string;
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly endLine: number;
  /** The source lines of the mutant before and after the change */
  readonly original: readonly string[];
  readonly mutated: readonly string[];
  readonly replacement: string;
  /** Tests that run the mutated code (all passed: the mutant survived) */
  readonly coveredBy: readonly SurvivorTest[];
}

export interface SurvivorList {
  /** The ABAP JSON report, relative to the project */
  readonly report: string;
  readonly totals: { readonly mutants: number; readonly survived: number; readonly noCoverage: number };
  readonly survivors: readonly Survivor[];
}

export interface SurvivorsInput {
  readonly projectDir: string;
  /** ABAP report of `abap-json`; default {@link DEFAULT_JSON_FILE} */
  readonly reportFile?: string;
  /** Statuses to list, upper or lower case; default {@link UNDETECTED}. An unknown one throws */
  readonly statuses?: readonly string[];
}

/**
 * `stryker-abap survivors`: the undetected mutants of the last run from the ABAP JSON report (`abap-json`), in
 * source order, each with the change and the tests that cover it. Only the report is read, so it also works on a
 * report from CI.
 */
export function listSurvivors(input: SurvivorsInput): SurvivorList {
  const statuses = new Set(input.statuses === undefined ? UNDETECTED : parseStatuses(input.statuses));
  const reportFile = path.resolve(input.projectDir, input.reportFile ?? DEFAULT_JSON_FILE);
  if (!existsSync(reportFile)) {
    throw new Error(
      `${path.relative(input.projectDir, reportFile)} not found: run "stryker-abap run" with the reporter "abap-json" first`,
    );
  }
  const report = JSON.parse(readFileSync(reportFile, 'utf8')) as schema.MutationTestResult;
  const tests = new Map<string, SurvivorTest>();
  for (const [file, result] of Object.entries(report.testFiles ?? {})) {
    for (const t of result.tests) {
      tests.set(t.id, {
        id: t.id,
        name: t.name,
        ...(file === '' ? {} : { file }),
        ...(t.location === undefined ? {} : { line: t.location.start.line }),
      });
    }
  }
  const all = Object.entries(report.files).flatMap(([file, result]) =>
    result.mutants.map((m) => ({ file, result, m })),
  );
  const survivors = all
    .filter(({ m }) => statuses.has(m.status))
    .sort((a, b) =>
      a.file === b.file
        ? a.m.location.start.line - b.m.location.start.line || a.m.location.start.column - b.m.location.start.column
        : a.file < b.file
          ? -1
          : 1,
    )
    .map(({ file, result, m }): Survivor => {
      const [original, mutated] = sourceChange(result.source, m);
      const codeUnit = m.description?.includes(' in ')
        ? m.description.slice(m.description.lastIndexOf(' in ') + 4)
        : undefined;
      return {
        id: m.id,
        status: m.status,
        mutator: m.mutatorName,
        ...(codeUnit === undefined ? {} : { codeUnit }),
        file,
        line: m.location.start.line,
        column: m.location.start.column,
        endLine: m.location.end.line,
        original,
        mutated,
        replacement: m.replacement ?? '',
        coveredBy: (m.coveredBy ?? []).map((id) => tests.get(id) ?? { id, name: id }),
      };
    });
  return {
    report: path.relative(input.projectDir, reportFile),
    totals: {
      mutants: all.length,
      survived: all.filter(({ m }) => m.status === 'Survived').length,
      noCoverage: all.filter(({ m }) => m.status === 'NoCoverage').length,
    },
    survivors,
  };
}

/** The statuses as the report writes them; throws if one does not exist or there is none. */
function parseStatuses(names: readonly string[]): schema.MutantStatus[] {
  const find = (name: string) => STATUSES.find((s) => s.toLowerCase() === name.toLowerCase());
  const unknown = names.filter((name) => find(name) === undefined);
  if (unknown.length > 0 || names.length === 0) {
    throw new Error(
      `${names.length === 0 ? 'No mutant status given' : `Unknown mutant status: ${unknown.join(', ')}`}. ` +
        `Possible: ${STATUSES.join(', ')}`,
    );
  }
  return names.flatMap((name) => find(name) ?? []);
}

/** The list for the console: one block per mutant, as `abap-clear-text` shows them, with the covering tests. */
export function formatSurvivors(list: SurvivorList): string {
  const blocks = list.survivors.map((s) =>
    [
      `[${s.status}] ${s.mutator}${s.codeUnit === undefined ? '' : ` in ${s.codeUnit}`} (${s.id})`,
      `${s.file}:${s.line}:${s.column}`,
      ...s.original.map((l) => `-   ${l}`.trimEnd()),
      ...s.mutated.map((l) => `+   ${l}`.trimEnd()),
      s.coveredBy.length === 0
        ? 'Covered by no test'
        : `Covered by ${s.coveredBy.length} test(s):\n${s.coveredBy
            .map(
              (t) =>
                `  ${t.name}${t.file === undefined ? '' : ` (${t.file}${t.line === undefined ? '' : `:${t.line}`})`}`,
            )
            .join('\n')}`,
    ].join('\n'),
  );
  const { mutants, survived, noCoverage } = list.totals;
  return [
    ...blocks.map((b) => b + '\n'),
    `${list.survivors.length} of ${mutants} mutant(s) listed (${survived} survived, ${noCoverage} without coverage), from ${list.report}`,
    '',
  ].join('\n');
}
