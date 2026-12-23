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
import { calculateMutationTestMetrics } from 'mutation-testing-metrics';
import { beforeAll, describe, expect, it } from 'vitest';
import { readMapping, type MappedSwitchMutant, type MutantMapping } from '@abap/stryker-engine';
import { expectedTable2 } from '../../engine/test/mutators/expected-table2.js';

/**
 * `stryker-abap run` on the fixture (fixtures/mutation-targets/stryker.config.mjs) runs
 * through, Stryker reports the ABAP mutants with the right statuses, and coverage per test cuts the test runs.
 * The abap-* reporters show the ABAP source with its mutants, with Stryker's score, valid against the schema.
 * Every mutant of table 2 (ABAP specific mutators) is in the report and killed by the test of its method.
 * Needs the build (npm run build): the CLI and the plugins run from dist, as for users.
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURE = path.join(ROOT, 'fixtures/mutation-targets');
const BIN = path.join(ROOT, 'packages/cli/dist/bin.js');
const TESTS = 171;

interface ReportMutant {
  readonly mutatorName: string;
  readonly status: string;
  readonly location: { readonly start: { readonly line: number; readonly column: number } };
  readonly killedBy?: string[];
  readonly coveredBy?: string[];
  readonly testsCompleted?: number;
}

interface Report {
  readonly files: Record<string, { readonly mutants: ReportMutant[] }>;
  readonly testFiles?: Record<string, { readonly tests: { readonly id: string; readonly name: string }[] }>;
}

/** A switch mutant with its Stryker result; test ids replaced by names (`OBJECT: class->method`). */
interface Result {
  readonly mutant: MappedSwitchMutant;
  readonly status: string;
  readonly killedBy: string[];
  readonly coveredBy: string[];
  readonly testsCompleted: number;
}

let exitCode: number | null;
let output = '';
let results: Result[];
let mutantCount: number;
let mapping: MutantMapping;
let strykerReport: schema.MutationTestResult;

beforeAll(async () => {
  if (!existsSync(BIN)) {
    throw new Error('packages/cli/dist is missing: run npm run build');
  }
  await rm(path.join(FIXTURE, 'reports'), { recursive: true, force: true });
  exitCode = await new Promise<number | null>((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, 'run'], { cwd: FIXTURE, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', resolve);
  });
  mapping = await readMapping(path.join(FIXTURE, '.stryker-abap/mapping.json'));
  mutantCount = mapping.mutants.length;
  const text = await readFile(path.join(FIXTURE, 'reports/mutation.json'), 'utf8');
  strykerReport = JSON.parse(text) as schema.MutationTestResult;
  const report = JSON.parse(text) as Report;
  const names = new Map(
    Object.values(report.testFiles ?? {}).flatMap((f) => f.tests.map((t) => [t.id, t.name] as const)),
  );
  // Stryker counts lines from 1 and columns from 1 in the report; mapping.json has 0-based columns
  const byLocation = new Map(mapping.mutants.map((m) => [`${m.js.line}:${m.js.column + 1}`, m]));
  results = Object.values(report.files)
    .flatMap((f) => f.mutants)
    .filter((m) => m.mutatorName === 'BooleanLiteral' && m.status !== 'Ignored')
    .map((m) => {
      const mutant = byLocation.get(`${m.location.start.line}:${m.location.start.column}`);
      if (mutant === undefined) {
        throw new Error(`Stryker mutant at ${m.location.start.line}:${m.location.start.column} is no switch point`);
      }
      const name = (id: string) => names.get(id) ?? id;
      return {
        mutant,
        status: m.status,
        killedBy: (m.killedBy ?? []).map(name),
        coveredBy: (m.coveredBy ?? []).map(name),
        testsCompleted: m.testsCompleted ?? 0,
      };
    });
});

const methodOf = (m: MappedSwitchMutant) => m.codeUnit.split('=>')[1]!.toLowerCase();
const testMethod = (test: string) => test.split('->')[1];

describe('stryker-abap run on the fixture (end to end)', () => {
  it('runs through with a green dry run', () => {
    expect(exitCode, output).toBe(0);
    expect(output).toContain(`Initial test run succeeded. Ran ${TESTS} tests`);
  });

  it('gives Stryker exactly one mutant per ABAP mutant', () => {
    expect(mutantCount).toBe(908);
    expect(results).toHaveLength(mutantCount);
    expect(new Set(results.map((r) => r.mutant.id)).size).toBe(mutantCount);
  });

  it('reports the expected statuses', () => {
    const count = (status: string) => results.filter((r) => r.status === status).length;
    expect({
      Killed: count('Killed'),
      Survived: count('Survived'),
      NoCoverage: count('NoCoverage'),
      Timeout: count('Timeout'),
    }).toEqual({ Killed: 878, Survived: 24, NoCoverage: 4, Timeout: 2 });
  });

  it('kills every mutant with the test named after its method', () => {
    const wrong = results
      .filter((r) => r.status === 'Killed' && !r.killedBy.some((t) => testMethod(t) === methodOf(r.mutant)))
      .map((r) => `${r.mutant.codeUnit} ${r.mutant.operator}: ${r.killedBy.join(', ')}`);
    expect(wrong).toEqual([]);
  });

  it('kills four sample mutants with their tests', () => {
    const killer = (method: string, operator: string, replacement?: string) =>
      results
        .filter((r) => methodOf(r.mutant) === method && r.mutant.operator === operator)
        .filter((r) => replacement === undefined || r.mutant.original === replacement)
        .map((r) => [r.status, r.killedBy.map(testMethod)]);
    expect(killer('arith_addition', 'AdditionNegation')).toEqual([['Killed', ['arith_addition']]]);
    expect(killer('case_when', 'FilledStringToEmpty', "'B'")).toEqual([['Killed', ['case_when']]]);
    expect(killer('cond_if', 'IfConditionToFalse')).toEqual([['Killed', ['cond_if']]]);
    expect(killer('block_loop', 'LoopBodyRemoval')).toEqual([['Killed', ['block_loop']]]);
  });

  it('reports every mutant of table 2 and kills it with the test of its method', () => {
    const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();
    // Off by default (equivalent mutants): not in the run
    const offByDefault = ['BinarySearchRemoval', 'SingleToUpToOneRows'];
    const expected = new Map<string, number>();
    for (const { method, mutations } of expectedTable2) {
      for (const mutation of mutations) {
        const operator = mutation.slice(0, mutation.indexOf(':'));
        const [original, replacement] = mutation.slice(operator.length + 2).split(' -> ');
        if (!offByDefault.includes(operator)) {
          const key = `${method} ${original} -> ${replacement}`;
          expected.set(key, (expected.get(key) ?? 0) + 1);
        }
      }
    }
    // The group may be a Stryker group: the same mutation of both is one mutant (see mutator_mapping.md)
    const outcome: string[] = [];
    for (const [key, count] of expected) {
      const found = results.filter(
        (r) => `${methodOf(r.mutant)} ${collapse(r.mutant.original)} -> ${collapse(r.mutant.replacement)}` === key,
      );
      if (found.length !== count) {
        outcome.push(`${key}: ${found.length} of ${count} in the report`);
      }
      for (const r of found) {
        const method = methodOf(r.mutant);
        const killed =
          r.status === 'Timeout' || (r.status === 'Killed' && r.killedBy.some((t) => testMethod(t) === method));
        if (!killed) {
          outcome.push(`${key}: ${r.status}`);
        }
      }
    }
    // Equivalent CATCH cx_root (only cx_sy_zerodivide can occur) and the test double of do_commit/do_rollback (compatibility-matrix.md)
    expect(outcome.sort()).toEqual([
      'do_commit COMMIT WORK. -> : NoCoverage',
      'do_rollback ROLLBACK WORK. -> : NoCoverage',
      'exc_catch_specific cx_sy_zerodivide -> cx_root: Survived',
      // The test counts the rows only; the order is checked in fixtures/statement-targets (sql_order_default)
      'sql_up_to_rows carrid -> carrid DESCENDING: Survived',
      'sql_up_to_rows connid -> connid DESCENDING: Survived',
      'sql_up_to_rows fldate -> fldate DESCENDING: Survived',
    ]);
  });

  it('kills the removed calls of COMMIT WORK / ROLLBACK WORK (table 2, rows 183/184) with their tests', () => {
    const removal = (method: string) =>
      results
        .filter((r) => methodOf(r.mutant) === method && r.mutant.operator === 'MethodBodyRemoval')
        .map((r) => [r.status, r.killedBy.map(testMethod)]);
    expect(removal('tx_commit')).toEqual([['Killed', ['tx_commit']]]);
    expect(removal('tx_rollback')).toEqual([['Killed', ['tx_rollback']]]);
  });

  it('runs about one test per mutant thanks to coverage per test, instead of all 171', () => {
    const tests = results.reduce((n, r) => n + r.testsCompleted, 0);
    expect(tests).toBeLessThan(mutantCount * 2);
    expect(tests).toBeLessThan((mutantCount * TESTS) / 50);
  });
});

const ABAP_SOURCE = 'src/zcl_mutation_targets.clas.abap';
const ABAP_TESTS = 'src/zcl_mutation_targets.clas.testclasses.abap';

describe('abap-* reporters on the fixture (end to end)', () => {
  let abap: schema.MutationTestResult;
  beforeAll(async () => {
    abap = JSON.parse(
      await readFile(path.join(FIXTURE, 'reports/mutation/mutation.json'), 'utf8'),
    ) as schema.MutationTestResult;
  });

  it('reports without errors: Stryker only logs a failing reporter and still exits with 0', () => {
    expect(output).not.toContain("An error occurred during 'wrapUp'");
  });

  it('abap-json is valid against the mutation-testing-report-schema', () => {
    const reportSchema = createRequire(import.meta.url)(
      'mutation-testing-report-schema/mutation-testing-report-schema.json',
    ) as object;
    const validate = new Ajv({ strict: false }).compile(reportSchema);
    expect(validate(abap), JSON.stringify(validate.errors?.slice(0, 3))).toBe(true);
  });

  it('reports the ABAP source with every ABAP mutant, without the ignored JS literals', async () => {
    expect(Object.keys(abap.files)).toEqual([ABAP_SOURCE]);
    const file = abap.files[ABAP_SOURCE]!;
    expect(file.language).toBe('abap');
    expect(file.source).toBe(await readFile(path.join(FIXTURE, ABAP_SOURCE), 'utf8'));
    expect(file.mutants.map((m) => m.id).sort()).toEqual(mapping.mutants.map((m) => m.id).sort());
    const statuses = Object.fromEntries(
      ['Killed', 'Survived', 'NoCoverage', 'Timeout', 'Ignored'].map((s) => [
        s,
        file.mutants.filter((m) => m.status === s).length,
      ]),
    );
    expect(statuses).toEqual({ Killed: 878, Survived: 24, NoCoverage: 4, Timeout: 2, Ignored: 0 });
  });

  it('places each mutant at its ABAP range with group, operator and replacement', () => {
    const byId = new Map(mapping.mutants.map((m) => [m.id, m]));
    const wrong = abap.files[ABAP_SOURCE]!.mutants.filter((m) => {
      const mapped = byId.get(m.id)!;
      return (
        JSON.stringify(m.location) !== JSON.stringify(mapped.range) ||
        m.mutatorName !== `${mapped.mutatorName}.${mapped.operator}` ||
        m.description !== `${mapped.mutatorName}.${mapped.operator} in ${mapped.codeUnit}` ||
        m.replacement !== mapped.replacement
      );
    });
    expect(wrong).toEqual([]);
  });

  it('has the mutation score of Stryker', () => {
    const stryker = calculateMutationTestMetrics(strykerReport).systemUnderTestMetrics.metrics;
    const ours = calculateMutationTestMetrics(abap).systemUnderTestMetrics.metrics;
    expect(ours.mutationScore).toBe(stryker.mutationScore);
    expect(ours.mutationScoreBasedOnCoveredCode).toBe(stryker.mutationScoreBasedOnCoveredCode);
    expect(ours.totalValid).toBe(stryker.totalValid);
    expect(ours.mutationScore).toBeCloseTo((880 / 908) * 100, 10);
  });

  it('shows the tests in the ABAP test classes at their methods', () => {
    expect(Object.keys(abap.testFiles ?? {})).toEqual([ABAP_TESTS]);
    const tests = abap.testFiles![ABAP_TESTS]!.tests;
    expect(tests).toHaveLength(TESTS);
    expect(tests.filter((t) => t.location === undefined)).toEqual([]);
    const addition = tests.find((t) => t.name === 'ZCL_MUTATION_TARGETS: ltc_operators->arith_addition');
    expect(addition?.location?.start.line).toBeGreaterThan(40);
  });

  it('abap-html embeds the ABAP report', async () => {
    const html = await readFile(path.join(FIXTURE, 'reports/mutation/mutation.html'), 'utf8');
    expect(html).toContain('<mutation-test-report-app titlePostfix="stryker-abap">');
    // Only config.mutate still names the transpiled files: it is the config Stryker ran with
    expect(html).toContain(`app.report = {"files":{"${ABAP_SOURCE}":{"language":"abap"`);
    expect(html.match(/\.clas\.mjs\b/g)?.length).toBe(1);
  });

  it('abap-clear-text lists the survivors in ABAP and the score of all files', () => {
    expect(output).toMatch(
      new RegExp(
        `\\[Survived\\] EqualityOperator\\.\\w+ in ZCL_MUTATION_TARGETS=>\\w+ \\([0-9a-f]{12}\\)\\n${ABAP_SOURCE}:\\d+:\\d+`,
      ),
    );
    expect(output).toMatch(/All files\s+\|\s+96\.92 \|/);
  });
});
