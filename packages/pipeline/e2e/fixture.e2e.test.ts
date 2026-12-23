// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MappedSwitchMutant } from '@abap/stryker-engine';
import { MARKER_PREFIX, prepare, type PrepareOptions, type PrepareResult } from '@abap/stryker-pipeline';

/**
 * The fixture with all mutants built in transpiles without errors, and the switch points
 * are neutral, i.e. every ABAP Unit test has the same result as on the unmutated fixture: without postprocessing (the
 * switch class is called) and with it (all switch literals `true`). Switching single literals to `false` activates
 * exactly their mutant.
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURE_FILE = path.join(ROOT, 'fixtures/mutation-targets/src/zcl_mutation_targets.clas.abap');
const OUT = 'packages/pipeline/.stryker-abap';

const options = (name: string, extra: Partial<PrepareOptions> = {}): PrepareOptions => ({
  projectDir: ROOT,
  sourceDirs: ['fixtures/mutation-targets/src'],
  dependencyDirs: ['fixtures/mutation-targets/ddic-stubs'],
  // Cloned from GitHub on the first run (or from a mirror in OPEN_ABAP_URL), then taken from .stryker-abap/cache
  openAbap: process.env.OPEN_ABAP_URL === undefined ? {} : { url: process.env.OPEN_ABAP_URL },
  outDir: `${OUT}/${name}`,
  setup: { filename: 'packages/pipeline/e2e/setup.mjs', preFunction: 'setup' },
  // Every build is a real one: the determinism check compares two builds, and tests write into the output
  cache: false,
  ...extra,
});

/** All operators, including those that are off by default. */
const ALL_OPERATORS = {
  include: [
    '*',
    'BlockStatement.WhileBodyRemoval',
    'ConditionalExpression.WhileConditionToTrue',
    'AbapItabRead.BinarySearchRemoval',
    'AbapSqlResult.SingleToUpToOneRows',
  ],
};

/** Runs the fixture's ABAP Unit tests; result per `class->method`: passed or failed. */
async function runTests(build: PrepareResult, filter = 'ZCL_MUTATION_TARGETS'): Promise<Map<string, boolean>> {
  const output = await new Promise<string>((resolve, reject) => {
    const child = spawn(process.execPath, ['--expose-gc', 'index.mjs', '--keep-going', '--filter', filter], {
      cwd: build.outputDir,
    });
    let out = '';
    child.stdout.on('data', (c: Buffer) => (out += c.toString()));
    child.stderr.on('data', (c: Buffer) => (out += c.toString()));
    child.on('error', reject);
    child.on('close', () => resolve(out));
  });
  const results = new Map<string, boolean>();
  for (const [, test, failed] of output.matchAll(/^ZCL_MUTATION_TARGETS: running (\w+->\w+)(, FAILED)?$/gm)) {
    results.set(test!, results.get(test!) !== false && failed === undefined);
  }
  return results;
}

/** Lines of the fixture between `METHOD <name>.` and its `ENDMETHOD.` */
async function methodLines(name: string): Promise<{ from: number; to: number }> {
  const lines = (await readFile(FIXTURE_FILE, 'utf8')).split('\n');
  const from = lines.findIndex((l) => l.trim().toLowerCase() === `method ${name}.`) + 1;
  const to = lines.findIndex((l, i) => i >= from && l.trim().toLowerCase() === 'endmethod.') + 1;
  expect(from).toBeGreaterThan(0);
  return { from, to };
}

async function mutantIn(build: PrepareResult, method: string, operator: string, original?: string) {
  const { from, to } = await methodLines(method);
  const found = build.mapping.mutants.filter(
    (m) =>
      m.operator === operator &&
      m.range.start.line > from &&
      m.range.start.line < to &&
      (original === undefined || m.original === original),
  );
  expect(found).toHaveLength(1);
  return found[0]!;
}

/** Sets the switch literals of the mutants to `false`, runs all tests and restores the files. */
async function withActive(build: PrepareResult, mutants: readonly MappedSwitchMutant[]) {
  const changed = new Map<string, string>();
  for (const m of mutants) {
    const file = path.join(build.outDir, m.js.file);
    const code = changed.get(file) ?? (await readFile(file, 'utf8'));
    const literal = `true /*${MARKER_PREFIX}${m.id}*/`;
    expect(code.split(literal)).toHaveLength(2);
    changed.set(file, code.replace(literal, `false /*${MARKER_PREFIX}${m.id}*/`));
  }
  const originals = new Map<string, string>();
  for (const [file, code] of changed) {
    originals.set(file, await readFile(file, 'utf8'));
    await writeFile(file, code);
  }
  try {
    return await runTests(build);
  } finally {
    for (const [file, code] of originals) {
      await writeFile(file, code);
    }
  }
}

describe('pipeline on the fixture (end to end)', () => {
  let baseline: PrepareResult;
  let neutral: PrepareResult;
  let postprocessed: PrepareResult;
  let expected: Map<string, boolean>;

  beforeAll(async () => {
    baseline = await prepare(options('e2e-baseline', { mutators: { include: [] } }));
    neutral = await prepare(options('e2e-neutral', { mutators: ALL_OPERATORS, postprocess: false }));
    postprocessed = await prepare(options('e2e-postprocessed', { mutators: ALL_OPERATORS }));
    expected = await runTests(baseline);
  });

  it('runs the unmutated fixture: all tests green except auth_check (KI-5, default)', () => {
    expect(baseline.mapping.mutants).toEqual([]);
    expect(expected.size).toBe(171);
    expect([...expected].filter(([, passed]) => !passed).map(([test]) => test)).toEqual([
      'ltc_side_effects->auth_check',
    ]);
  });

  it('builds every mutant in, with one switch point per mutant', async () => {
    expect(neutral.mapping.compileErrors).toEqual([]);
    expect(neutral.mapping.mutants).toHaveLength(914);
    expect(postprocessed.mapping.mutants.map((m) => m.id)).toEqual(neutral.mapping.mutants.map((m) => m.id));
    const abap = await readFile(
      path.join(postprocessed.abapDir, 'fixtures/mutation-targets/src', path.basename(FIXTURE_FILE)),
      'utf8',
    );
    expect(abap.match(/zcl_stryker_abap=>original\(/g)).toHaveLength(914);
    for (const m of postprocessed.mapping.mutants.slice(0, 50)) {
      const lines = (await readFile(path.join(postprocessed.outDir, m.js.file), 'utf8')).split('\n');
      expect(lines[m.js.line - 1]!.slice(m.js.column)).toMatch(new RegExp(`^true /\\*${MARKER_PREFIX}${m.id}\\*/`));
    }
  });

  it('builds deterministically: a second build gives the same mapping and JavaScript byte for byte', async () => {
    const again = await prepare(options('e2e-postprocessed-again', { mutators: ALL_OPERATORS }));
    const bytes = (build: PrepareResult, file: string) => readFile(path.join(build.outDir, file), 'utf8');
    expect(await bytes(again, 'mapping.json')).toBe(await bytes(postprocessed, 'mapping.json'));
    const js = postprocessed.mapping.mutants[0]!.js.file;
    expect(await bytes(again, js)).toBe(await bytes(postprocessed, js));
  });

  it('keeps every test result when the switch class is called (no postprocessing)', async () => {
    expect(await runTests(neutral)).toEqual(expected);
  });

  it('keeps every test result with all switch literals true (postprocessed)', async () => {
    expect(await runTests(postprocessed)).toEqual(expected);
  });

  it.each([
    ['statement', 'arith_addition', 'AdditionNegation', undefined, 'ltc_operators->arith_addition'],
    ['block (WHEN header)', 'case_when', 'FilledStringToEmpty', "'B'", 'ltc_control_flow->case_when'],
    ['block (IF condition)', 'cond_if', 'IfConditionToFalse', undefined, 'ltc_control_flow->cond_if'],
    ['body removal', 'block_loop', 'LoopBodyRemoval', undefined, 'ltc_control_flow->block_loop'],
  ])('activates exactly its mutant when one literal is false: %s', async (_, method, operator, original, test) => {
    const mutant = await mutantIn(postprocessed, method, operator, original);
    const results = await withActive(postprocessed, [mutant]);
    const changed = [...results].filter(([name, passed]) => expected.get(name) !== passed).map(([name]) => name);
    expect(changed).toEqual([test]);
  });
});
