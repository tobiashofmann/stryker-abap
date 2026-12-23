// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Ajv } from 'ajv';
import type { schema } from '@stryker-mutator/api/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { readMapping, type MutantMapping } from '@abap/stryker-engine';

/**
 * Runs fixtures/custom-rules: the declarative rules and a mutator plugin yield
 * mutants, Stryker disable comments suppress built-in and custom mutants with their reason in the ABAP report, and
 * `explain` shows a mutant. Needs the build (npm run build): the CLI runs from dist, as for users.
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURE = path.join(ROOT, 'fixtures/custom-rules');
const BIN = path.join(ROOT, 'packages/cli/dist/bin.js');

function cli(args: string[]): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(process.execPath, [BIN, ...args], { cwd: FIXTURE, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });
}

let run: { code: number | null; output: string };
let report: schema.MutationTestResult;
let mapping: MutantMapping;

beforeAll(async () => {
  if (!existsSync(BIN)) {
    throw new Error('packages/cli/dist is missing: run npm run build');
  }
  await rm(path.join(FIXTURE, 'reports'), { recursive: true, force: true });
  run = await cli(['run']);
  report = JSON.parse(
    await readFile(path.join(FIXTURE, 'reports/mutation/mutation.json'), 'utf8'),
  ) as schema.MutationTestResult;
  mapping = await readMapping(path.join(FIXTURE, '.stryker-abap/mapping.json'));
});

describe('custom rules, plugins and disable comments (end to end)', () => {
  it('runs through and counts the ignored mutants', () => {
    expect(run.code, run.output).toBe(0);
    expect(run.output).toContain('stryker-abap: 5 mutants, 0 compile errors, 6 ignored, 5 tests');
    expect(run.output).not.toContain('warning');
    expect(mapping.ignored).toHaveLength(6);
  });

  it('reports rule, plugin and built-in mutants with their status; disabled ones as Ignored with the reason', () => {
    const mutants = Object.values(report.files)
      .flatMap((f) => f.mutants)
      .sort((a, b) => a.location.start.line - b.location.start.line || a.mutatorName.localeCompare(b.mutatorName))
      .map(
        (m) =>
          `${m.location.start.line} ${m.mutatorName} ${m.status}` +
          (m.status === 'Ignored' ? `: ${m.statusReason}` : ''),
      );
    expect(mutants).toEqual([
      '25 CustomLoggerRemoval.Removal Killed',
      '27 CustomCurrencySwap.Replacement Killed',
      '33 EqualityOperator.GreaterThanBoundary Ignored: boundary irrelevant for the business logic',
      '33 EqualityOperator.GreaterThanNegation Ignored: boundary irrelevant for the business logic',
      '34 ArithmeticOperator.SubtractionNegation Killed',
      '43 ArithmeticOperator.AdditionNegation Ignored: legacy code, to be replaced',
      '43 ArithmeticOperator.MultiplicationNegation Ignored: legacy code, to be replaced',
      '44 CustomLoggerRemoval.Removal Ignored: legacy code, to be replaced',
      '51 CustomCurrencySwap.Replacement Ignored: always displayed in EUR',
      '55 ArithmeticOperator.AdditionNegation Killed',
      '60 CustomClearRemoval.Removal Killed',
    ]);
  });

  it('is valid against the mutation-testing-report-schema', () => {
    const reportSchema = createRequire(import.meta.url)(
      'mutation-testing-report-schema/mutation-testing-report-schema.json',
    ) as object;
    const validate = new Ajv({ strict: false }).compile(reportSchema);
    expect(validate(report), JSON.stringify(validate.errors?.slice(0, 3))).toBe(true);
  });

  it('lists the custom mutators of the config', async () => {
    const { code, output } = await cli(['list-mutators', '--json']);
    expect(code, output).toBe(0);
    const custom = (JSON.parse(output) as { mutators: { name: string; origin: string }[] }).mutators.filter(
      (m) => m.origin === 'custom',
    );
    expect(custom.map((m) => m.name)).toEqual(['CustomClearRemoval', 'CustomCurrencySwap', 'CustomLoggerRemoval']);
  });

  it('explains a killed and an ignored mutant', async () => {
    const mutants = Object.values(report.files).flatMap((f) => f.mutants);
    const killed = mutants.find((m) => m.mutatorName === 'CustomClearRemoval.Removal')!;
    const explained = await cli(['explain', killed.id.slice(0, 8)]);
    expect(explained.code, explained.output).toBe(0);
    expect(explained.output).toContain(
      `Mutant ${killed.id}: CustomClearRemoval.Removal in ZCL_PRICE_CALCULATOR=>RESET_TOTAL`,
    );
    expect(explained.output).toContain('-       CLEAR mv_total.\n+\n');
    expect(explained.output).toContain('ZCL_PRICE_CALCULATOR: ltc_price_calculator->reset_total  (killed it)');

    const ignored = mutants.find((m) => m.statusReason === 'always displayed in EUR')!;
    const reason = await cli(['explain', ignored.id]);
    expect(reason.output).toContain('Status: Ignored (always displayed in EUR)');
  });
});
