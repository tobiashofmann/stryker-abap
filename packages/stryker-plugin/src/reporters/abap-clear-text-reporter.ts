// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { schema } from '@stryker-mutator/api/core';
import { calculateMetrics, type Metrics } from 'mutation-testing-metrics';
import { AbapReporter, type AbapReport } from './abap-reporter.js';
import { mutatorSummary, type MutatorCounts } from './mutator-summary.js';

/** Statuses whose mutants are listed: those the tests did not detect. */
const LISTED: readonly schema.MutantStatus[] = ['Survived', 'NoCoverage'];

/**
 * `abap-clear-text`: the undetected ABAP mutants with their source lines, a score table per ABAP file and one per
 * mutator, on the console. `clearTextReporter.reportMutants`, `clearTextReporter.reportScoreTable` and
 * `abapClearTextReporter.reportMutatorTable` switch the parts off.
 */
export class AbapClearTextReporter extends AbapReporter {
  protected report({ report, metrics }: AbapReport): void {
    const settings = this.options.clearTextReporter as Partial<{ reportMutants: boolean; reportScoreTable: boolean }>;
    const parts: string[] = [];
    if (settings.reportMutants !== false) {
      parts.push(undetectedMutants(report));
    }
    if (settings.reportScoreTable !== false) {
      parts.push(scoreTable(report, metrics.systemUnderTestMetrics.metrics));
    }
    if (this.options.abapClearTextReporter?.reportMutatorTable !== false) {
      parts.push(mutatorTable(report));
    }
    process.stdout.write(parts.filter((p) => p !== '').join('\n') + '\n');
  }
}

/**
 * The undetected mutants, file by file in source order: status, mutator, mutant ID (for `stryker-abap explain`),
 * position and the line before and after.
 */
export function undetectedMutants(report: schema.MutationTestResult): string {
  const blocks: string[] = [];
  for (const [file, result] of Object.entries(report.files)) {
    for (const mutant of result.mutants.filter((m) => LISTED.includes(m.status))) {
      const { start } = mutant.location;
      const [before, after] = sourceChange(result.source, mutant);
      blocks.push(
        [
          `[${mutant.status}] ${mutant.description ?? mutant.mutatorName} (${mutant.id})`,
          `${file}:${start.line}:${start.column}`,
          ...before.map((line) => trimEnd(`-   ${line}`)),
          ...after.map((line) => trimEnd(`+   ${line}`)),
        ].join('\n'),
      );
    }
  }
  return blocks.map((b) => b + '\n').join('\n');
}

/** The source lines of the mutant before and after the change; a removal leaves a blank line. */
export function sourceChange(source: string, mutant: schema.MutantResult): [string[], string[]] {
  const lines = source.split(/\r?\n/);
  const { start, end } = mutant.location;
  const before = lines.slice(start.line - 1, end.line);
  const prefix = lines[start.line - 1]?.slice(0, start.column - 1) ?? '';
  const suffix = lines[end.line - 1]?.slice(end.column - 1) ?? '';
  const after = `${prefix}${mutant.replacement ?? ''}${suffix}`.split('\n');
  return [before.map(trimEnd), after.map(trimEnd)];
}

const COLUMNS = ['% score', '% covered', '# killed', '# timeout', '# survived', '# no cov', '# errors'] as const;
const MUTATOR_COLUMNS = [
  '% score',
  '# killed',
  '# timeout',
  '# survived',
  '# no cov',
  '# errors',
  '# ignored',
] as const;

/** Score table: one row per ABAP file and one for all files, like Stryker's `clear-text` reporter. */
export function scoreTable(report: schema.MutationTestResult, total: Metrics): string {
  const rows: [string, Metrics][] = [
    ['All files', total],
    ...Object.entries(report.files).map(([file, result]): [string, Metrics] => [
      file,
      calculateMetrics({ [file]: result }).metrics,
    ]),
  ];
  const cells = rows.map(([name, m]) => [
    name,
    percent(m.mutationScore),
    percent(m.mutationScoreBasedOnCoveredCode),
    String(m.killed),
    String(m.timeout),
    String(m.survived),
    String(m.noCoverage),
    String(m.runtimeErrors + m.compileErrors),
  ]);
  return table(['File', ...COLUMNS], cells);
}

/**
 * Score table per mutator: a row per group with its total, below it a row per operator of the group (indented),
 * groups and operators sorted by name; only mutators with mutants. The score is Stryker's (detected / valid).
 */
export function mutatorTable(report: schema.MutationTestResult): string {
  const row = (name: string, m: MutatorCounts): string[] => [
    name,
    percent(m.mutationScore),
    String(m.killed),
    String(m.timeout),
    String(m.survived),
    String(m.noCoverage),
    String(m.runtimeErrors + m.compileErrors),
    String(m.ignored),
  ];
  const cells = mutatorSummary(report).flatMap(({ group, operators }) => [
    row(group.name, group),
    ...operators.map((o) => row(`  ${o.name.slice(group.name.length + 1) || o.name}`, o)),
  ]);
  return cells.length === 0 ? '' : table(['Mutator', ...MUTATOR_COLUMNS], cells);
}

function table(header: readonly string[], cells: readonly (readonly string[])[]): string {
  const widths = header.map((h, i) => Math.max(h.length, ...cells.map((c) => c[i]!.length)));
  const line = (values: readonly string[]): string =>
    values.map((v, i) => (i === 0 ? v.padEnd(widths[i]!) : v.padStart(widths[i]!))).join(' | ');
  const separator = widths.map((w) => '-'.repeat(w)).join('-|-');
  return [separator, line(header), separator, ...cells.map(line), separator].join('\n');
}

function percent(value: number): string {
  return Number.isNaN(value) ? 'n/a' : value.toFixed(2);
}

function trimEnd(line: string): string {
  return line.replace(/\s+$/, '');
}
