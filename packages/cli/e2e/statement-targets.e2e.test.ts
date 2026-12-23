// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { schema } from '@stryker-mutator/api/core';
import { beforeAll, expect, it } from 'vitest';

/**
 * Table 3 of mutator_mapping.md on fixtures/statement-targets: every mutation is built in, runs, and is killed by the
 * test with the name of its method. Needs the build (npm run build): the CLI runs from dist, as for users.
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURE = path.join(ROOT, 'fixtures/statement-targets');
const BIN = path.join(ROOT, 'packages/cli/dist/bin.js');

/** Method → the mutations of table 3 in it, with how often they occur there. */
const EXPECTED: Readonly<Record<string, readonly string[]>> = {
  call_functional: ['AbapCall.MethodCallRemoval'],
  call_method: ['AbapCall.MethodCallRemoval'],
  call_inline: ['AbapCall.MethodCallRemoval'],
  clear_variable: ['AbapClear.ClearRemoval'],
  refresh_table: ['AbapClear.RefreshRemoval'],
  free_table: ['AbapClear.FreeRemoval'],
  move_corresponding: ['AbapAssignment.MoveCorrespondingRemoval'],
  assignment: ['AbapAssignment.AssignmentRemoval'],
  sort_default: ['AbapItabSort.DefaultToDescending'],
  condense_statement: ['AbapStringFunction.CondenseStatementRemoval'],
  condense_no_gaps: ['AbapStringFunction.NoGapsRemoval'],
  abs_value: ['AbapRounding.AbsRemoval'],
  bit_and: ['AbapIntegerArithmetic.BitAndToBitOr'],
  bit_or: ['AbapIntegerArithmetic.BitOrToBitAnd'],
  bit_xor: ['AbapIntegerArithmetic.BitXorToBitAnd'],
  instance_of: ['AbapReferenceCheck.IsInstanceOfNegation'],
  // Chained statements: one mutant per part
  chain_clear: ['AbapClear.ClearRemoval', 'AbapClear.ClearRemoval'],
  chain_values: [
    'AbapNumericLiteral.NumberDecrement',
    'AbapNumericLiteral.NumberIncrement',
    'AbapNumericLiteral.NumberDecrement',
    'AbapNumericLiteral.NumberIncrement',
  ],
  sql_insert: ['AbapSqlWrite.InsertRemoval'],
  // The removal is the whole method body here and belongs to BlockStatement
  sql_update: ['AbapSqlWhere.EqualityNegation', 'BlockStatement.MethodBodyRemoval'],
  sql_delete: ['AbapSqlWhere.EqualityNegation', 'BlockStatement.MethodBodyRemoval'],
  sql_modify: ['AbapSqlWrite.ModifyRemoval'],
  sql_between: ['AbapSqlWhere.BetweenNegation'],
  sql_in: ['AbapSqlWhere.InNegation'],
  sql_like: ['AbapSqlWhere.LikeNegation'],
  sql_having: ['AbapSqlWhere.GreaterThanBoundary', 'AbapSqlWhere.GreaterThanNegation'],
  sql_join_on: ['AbapSqlWhere.EqualityNegation'],
  sql_order_default: ['AbapSqlResult.DefaultToDescending'],
};

let output = '';
let code: number | null = null;
let killed: Map<string, string[]>;

beforeAll(async () => {
  if (!existsSync(BIN)) {
    throw new Error('packages/cli/dist is missing: run npm run build');
  }
  await rm(path.join(FIXTURE, 'reports'), { recursive: true, force: true });
  code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, 'run'], { cwd: FIXTURE, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', resolve);
  });
  const report = JSON.parse(
    await readFile(path.join(FIXTURE, 'reports/mutation/mutation.json'), 'utf8'),
  ) as schema.MutationTestResult;
  const tests = new Map(
    Object.values(report.testFiles ?? {}).flatMap((f) => f.tests.map((t) => [t.id, t.name.split('->')[1] ?? ''])),
  );
  killed = new Map();
  for (const mutant of Object.values(report.files).flatMap((f) => f.mutants)) {
    if (mutant.status === 'Killed') {
      const method = tests.get(mutant.killedBy?.[0] ?? '') ?? '';
      killed.set(method, [...(killed.get(method) ?? []), mutant.mutatorName]);
    }
  }
});

it('runs through without compile errors', () => {
  expect(code, output).toBe(0);
  expect(output).toContain('stryker-abap: 104 mutants, 0 compile errors, 0 ignored, 28 tests');
  expect(output).not.toContain('warning');
});

it.each(Object.entries(EXPECTED))('%s kills its mutations', (method, expected) => {
  const found = [...(killed.get(method) ?? [])];
  for (const name of expected) {
    const index = found.indexOf(name);
    expect(index, `${name} in ${found.join(', ')}`).not.toBe(-1);
    found.splice(index, 1);
  }
});
