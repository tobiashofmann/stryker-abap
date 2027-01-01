// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { MAPPING_FILE, TEST_LIST_FILE, readMapping, readTestList, type MappedMutant } from '@abap/stryker-engine';
import type { schema, StrykerOptions } from '@stryker-mutator/api/core';
import type { Logger } from '@stryker-mutator/api/logging';
import { commonTokens, tokens } from '@stryker-mutator/api/plugin';
import type { Reporter } from '@stryker-mutator/api/report';
import { calculateMutationTestMetrics, type MutationTestMetricsResult } from 'mutation-testing-metrics';
import type { AbapUnitRunnerOptions } from '../test-runner/abap-unit-runner.js';
import { toAbapReport } from './abap-report.js';

/** Options of the `abap-*` reporters in the Stryker config. */
export interface AbapReporterStrykerOptions extends StrykerOptions {
  /** The output folder of prepare is `abapUnit.outDir`, as for the TestRunner */
  abapUnit?: AbapUnitRunnerOptions;
  abapHtmlReporter?: { fileName?: string };
  abapJsonReporter?: { fileName?: string };
  /** `reportMutatorTable: false` leaves out the score table per mutator of `abap-clear-text` */
  abapClearTextReporter?: { reportMutatorTable?: boolean };
}

/**
 * Default files: those of Stryker's `html` and `json` reporters. An ABAP project has no JavaScript of its own to
 * report on; who also enables Stryker's `html` or `json` sets another file name for one of them.
 */
export const DEFAULT_HTML_FILE = 'reports/mutation/mutation.html';
export const DEFAULT_JSON_FILE = 'reports/mutation/mutation.json';

/** The ABAP report and its metrics. */
export interface AbapReport {
  readonly report: schema.MutationTestResult;
  readonly metrics: MutationTestMetricsResult;
  /** The mutants of `mapping.json`, by ID */
  readonly mutants: ReadonlyMap<string, MappedMutant>;
}

/** All `abap-*` reporters remap the same Stryker report once. */
const remapped = new WeakMap<object, Promise<AbapReport>>();

/** Maps Stryker's report to ABAP with the `mapping.json` and `tests.json` of the last prepare. */
export function abapReportOf(
  report: schema.MutationTestResult,
  options: AbapReporterStrykerOptions,
): Promise<AbapReport> {
  let result = remapped.get(report);
  if (result === undefined) {
    result = (async () => {
      const projectRoot = report.projectRoot ?? process.cwd();
      const outDir = path.resolve(projectRoot, options.abapUnit?.outDir ?? '.stryker-abap');
      const mapping = await readMapping(path.join(outDir, MAPPING_FILE));
      const abap = toAbapReport(report, {
        mapping,
        testList: await readTestList(path.join(outDir, TEST_LIST_FILE)),
        outDir,
        projectRoot,
        readSource: (file) => readFileSync(path.resolve(projectRoot, file), 'utf8'),
      });
      const mutants = [...mapping.mutants, ...mapping.compileErrors, ...mapping.ignored];
      return {
        report: abap,
        metrics: calculateMutationTestMetrics(abap),
        mutants: new Map(mutants.map((m) => [m.id, m])),
      };
    })();
    remapped.set(report, result);
  }
  return result;
}

/**
 * Base of the `abap-*` reporters: remaps the report when Stryker has it ready and reports it; Stryker waits for the
 * work in `wrapUp`.
 *
 * When the report cannot be remapped (it does not match `mapping.json`), Stryker only logs the error of `wrapUp`
 * (`An error occurred during 'wrapUp'`) and goes on. So the reporter sets the exit code to 1 itself, as Stryker does
 * for a broken threshold, and a reporter that writes a file removes the file of the last run at the start of the
 * mutation tests, so no stale ABAP report is left behind.
 */
export abstract class AbapReporter implements Reporter {
  static readonly inject = tokens(commonTokens.options, commonTokens.logger);
  private work: Promise<void> | undefined;

  constructor(
    protected readonly options: AbapReporterStrykerOptions,
    protected readonly log: Logger,
  ) {}

  onDryRunCompleted(): void {
    const file = this.outputFile();
    if (file !== undefined) {
      rmSync(file, { force: true });
    }
  }

  onMutationTestReportReady(report: Readonly<schema.MutationTestResult>): void {
    this.work = abapReportOf(report, this.options).then((abap) => this.report(abap));
    // wrapUp reports the error. With `incremental`, Stryker writes its incremental file before it calls wrapUp, and
    // Node.js would end the process for a rejection nobody has handled by then
    this.work.catch(() => undefined);
  }

  async wrapUp(): Promise<void> {
    try {
      await this.work;
    } catch (error) {
      process.exitCode = 1;
      throw error;
    }
  }

  /** The file this reporter writes, if any; removed at the start of the mutation tests. */
  protected outputFile(): string | undefined {
    return undefined;
  }

  protected abstract report(abap: AbapReport): Promise<void> | void;
}
