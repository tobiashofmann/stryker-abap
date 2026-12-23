// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { TEST_LIST_VERSION, type TestList } from '@abap/stryker-engine';
import type { Logger } from '@stryker-mutator/api/logging';
import {
  DryRunStatus,
  MutantRunStatus,
  TestStatus,
  type CompleteDryRunResult,
  type MutantRunOptions,
} from '@stryker-mutator/api/test-runner';
import { AbapUnitTestRunner, failureMessage, type AbapUnitRunnerOptions } from '@abap/stryker-plugin';

/**
 * A synthetic transpiler output: the shapes the runner relies on (local test class with `constructor_`,
 * `FRIENDS_ACCESS_INSTANCE`, hooks; `KERNEL_CX_ASSERT` fields) and Stryker's instrumentation helpers.
 * Mutant 1: `+` → `-` in `add`; mutant 2: static (module level); mutant 3: endless loop; mutant 4: breaks class_setup.
 */
const INSTRUMENTATION = `
const ns = () => (globalThis.__stryker__ ??= {});
export function cover(id) {
  const n = ns();
  const cov = (n.mutantCoverage ??= { static: {}, perTest: {} });
  const c = n.currentTestId ? (cov.perTest[n.currentTestId] ??= {}) : cov.static;
  c[id] = (c[id] ?? 0) + 1;
}
export function isActive(id) {
  const n = ns();
  if (n.activeMutant === id) {
    if (n.hitCount !== void 0 && ++n.hitCount > n.hitLimit) throw new Error('Stryker: Hit count limit reached (' + n.hitCount + ')');
    return true;
  }
  return false;
}
const value = (v) => ({ get: () => v });
export function assertEquals(act, exp) {
  if (act !== exp) {
    const cx = new Error('');
    Object.assign(cx, { msg: value('Expected ' + exp + ', got ' + act), expected: value(String(exp)), actual: value(String(act)) });
    throw cx;
  }
}
`;

const CODE = `
import { cover, isActive } from '../instrumentation.mjs';
export function add(a, b) { cover('1'); return isActive('1') ? a - b : a + b; }
cover('2');
export const LIMIT = isActive('2') ? 0 : 5;
export function loop() { cover('3'); let i = 0; while (isActive('3')) { i++; } return i; }
export class zcl_calc { static gv_calls = 0; }
abap.Classes.ZCL_CALC = zcl_calc;
export function count() { zcl_calc.gv_calls += isActive('5') ? 2 : 1; return zcl_calc.gv_calls; }
export function prepare() { cover('4'); if (isActive('4')) { throw new Error('broken class_setup'); } }
`;

const TESTS = `
import { assertEquals } from '../instrumentation.mjs';
import { add, count, LIMIT, loop, prepare } from './zcl_calc.clas.mjs';
export const log = [];
class Base {
  async constructor_() {
    const self = this;
    this.FRIENDS_ACCESS_INSTANCE = {
      setup: async () => { log.push('setup'); },
      teardown: async () => { log.push('teardown'); },
      adds: async () => { log.push('adds'); assertEquals(add(1, 2), 3); },
      limit: async () => { log.push('limit'); assertEquals(LIMIT, 5); },
      loops: async () => { log.push('loops'); assertEquals(loop(), 0); },
      counts: async () => { assertEquals(count(), 1); },
      spies: async () => { ltd_spy.gv_calls += add(1, 0); assertEquals(ltd_spy.gv_calls, 1); },
      adds_again: async () => { log.push('adds_again'); assertEquals(add(2, 2), 4); },
      divides: async () => { log.push('divides'); throw Object.assign(Object.create(cx_sy_zerodivide.prototype), { get_text: async () => ({ get: () => 'Division by zero' }) }); },
    };
    return self;
  }
}
class cx_sy_zerodivide {}
class ltd_spy { static gv_calls = 0; }
abap.Classes['CLAS-ZCL_CALC-LTD_SPY'] = ltd_spy;
export class ltc_calc extends Base {
  static async class_setup() { log.push('class_setup'); prepare(); }
  static async class_teardown() { log.push('class_teardown'); }
}
`;

const INIT = `
globalThis.initCount = (globalThis.initCount ?? 0) + 1;
globalThis.abap = {
  Classes: {
    CL_AUNIT_AUTHORITY_CHECK: {
      get_controller: async () => ({ get: () => ({ if_aunit_auth_check_controller$restrict_authorizations_to: async ({ auth_objset }) => { globalThis.restrictedTo = auth_objset; } }) }),
      create_auth_object_set: async () => 'empty set',
    },
  },
};
await import('./project/zcl_calc.clas.mjs');
`;

const list = (methods: string[]): TestList => ({
  version: TEST_LIST_VERSION,
  classes: [
    {
      objectName: 'ZCL_CALC',
      localClass: 'ltc_calc',
      file: 'output/project/zcl_calc.clas.testclasses.mjs',
      riskLevel: 'HARMLESS',
      methods,
    },
  ],
});

const root = mkdtempSync(path.join(tmpdir(), 'abap-unit-runner-'));
let count = 0;

/** A fresh output folder: modules are cached per URL, so every runner gets its own copy. */
function outputWith(methods: string[]): string {
  const outDir = path.join(root, `out-${count++}`);
  mkdirSync(path.join(outDir, 'output', 'project'), { recursive: true });
  writeFileSync(path.join(outDir, 'output', 'instrumentation.mjs'), INSTRUMENTATION);
  writeFileSync(path.join(outDir, 'output', 'init.mjs'), INIT);
  writeFileSync(path.join(outDir, 'output', 'project', 'zcl_calc.clas.mjs'), CODE);
  writeFileSync(path.join(outDir, 'output', 'project', 'zcl_calc.clas.testclasses.mjs'), TESTS);
  writeFileSync(path.join(outDir, 'tests.json'), JSON.stringify(list(methods)));
  return outDir;
}

const warnings: string[] = [];
const logger = new Proxy(
  {},
  {
    get: (_, name) =>
      name === 'warn'
        ? (message: string) => warnings.push(message)
        : name.toString().startsWith('is')
          ? () => false
          : () => undefined,
  },
) as Logger;

async function runnerFor(methods: string[], options: AbapUnitRunnerOptions = {}) {
  const outDir = outputWith(methods);
  const runner = new AbapUnitTestRunner({ abapUnit: { outDir, ...options } } as never, logger);
  await runner.init();
  const log = async () =>
    (
      (await import(pathToFileURL(path.join(outDir, 'output', 'project', 'zcl_calc.clas.testclasses.mjs')).href)) as {
        log: string[];
      }
    ).log;
  return { runner, log, outDir };
}

const id = (method: string) => `ZCL_CALC: ltc_calc->${method}`;

const mutantRun = (mutant: string, extra: Partial<MutantRunOptions> = {}): MutantRunOptions => ({
  activeMutant: { id: mutant } as MutantRunOptions['activeMutant'],
  timeout: 10_000,
  disableBail: false,
  sandboxFileName: 'zcl_calc.clas.mjs',
  mutantActivation: 'runtime',
  reloadEnvironment: false,
  ...extra,
});

const strykerGlobal = () => (globalThis as { __stryker__?: Record<string, unknown> }).__stryker__;

afterEach(() => {
  delete (globalThis as { __stryker__?: unknown }).__stryker__;
  warnings.length = 0;
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('abap-unit TestRunner', () => {
  it('puts static attributes back before each run, so a mutant does not see the state of the one before', async () => {
    const { runner } = await runnerFor(['counts']);
    const dry = (await runner.dryRun({ coverageAnalysis: 'off' } as never)) as CompleteDryRunResult;
    expect(dry.tests.map((t) => t.status)).toEqual([TestStatus.Success]);
    expect((await runner.mutantRun(mutantRun('1'))).status).toBe(MutantRunStatus.Survived);
    expect((await runner.mutantRun(mutantRun('5'))).status).toBe(MutantRunStatus.Killed);
    expect((await runner.mutantRun(mutantRun('1'))).status).toBe(MutantRunStatus.Survived);
    expect(warnings).toEqual([]);
  });

  it('puts static attributes of local test doubles back as well', async () => {
    const { runner } = await runnerFor(['spies']);
    for (let run = 0; run < 3; run++) {
      expect((await runner.mutantRun(mutantRun('5'))).status).toBe(MutantRunStatus.Survived);
    }
  });

  it('cannot reload its environment', async () => {
    const { runner } = await runnerFor(['adds']);
    expect(runner.capabilities()).toEqual({ reloadEnvironment: false });
  });

  it('runs every test in ABAP Unit order and reports per-test coverage', async () => {
    const { runner, log, outDir } = await runnerFor(['adds', 'limit', 'adds_again']);
    const result = (await runner.dryRun({
      coverageAnalysis: 'perTest',
      timeout: 10_000,
      disableBail: false,
    })) as CompleteDryRunResult;
    expect(result.status).toBe(DryRunStatus.Complete);
    expect(result.tests.map((t) => [t.id, t.name, t.status, t.fileName])).toEqual(
      ['adds', 'limit', 'adds_again'].map((m) => [
        id(m),
        id(m),
        TestStatus.Success,
        path.join(outDir, 'output/project/zcl_calc.clas.testclasses.mjs'),
      ]),
    );
    expect(await log()).toEqual([
      'class_setup',
      ...['adds', 'limit', 'adds_again'].flatMap((m) => ['setup', m, 'teardown']),
      'class_teardown',
    ]);
    // Module level code runs while loading (static); hits in class_setup count for every test of the class
    expect(result.mutantCoverage).toEqual({
      static: { '2': 1 },
      perTest: {
        [id('adds')]: { '1': 1, '4': 1 },
        [id('limit')]: { '4': 1 },
        [id('adds_again')]: { '1': 1, '4': 1 },
      },
    });
    expect(strykerGlobal()?.currentTestId).toBeUndefined();
  });

  it('leaves the coverage out with coverageAnalysis off and keeps it static with all', async () => {
    const off = await (
      await runnerFor(['adds'])
    ).runner.dryRun({ coverageAnalysis: 'off', timeout: 1, disableBail: false });
    expect(off).not.toHaveProperty('mutantCoverage');
    delete (globalThis as { __stryker__?: unknown }).__stryker__;
    const all = (await (
      await runnerFor(['adds'])
    ).runner.dryRun({
      coverageAnalysis: 'all',
      timeout: 1,
      disableBail: false,
    })) as CompleteDryRunResult;
    expect(all.mutantCoverage?.perTest).toEqual({});
    expect(all.mutantCoverage?.static).toEqual({ '1': 1, '2': 1, '4': 1 });
  });

  it('kills a mutant with the message of cl_abap_unit_assert and runs only the filtered tests', async () => {
    const { runner, log } = await runnerFor(['adds', 'limit', 'adds_again']);
    await runner.dryRun({ coverageAnalysis: 'perTest', timeout: 10_000, disableBail: false });
    (await log()).length = 0;
    const result = await runner.mutantRun(mutantRun('1', { testFilter: [id('adds_again')] }));
    expect(result).toEqual({
      status: MutantRunStatus.Killed,
      killedBy: [id('adds_again')],
      failureMessage: 'Expected 4, got 0 (expected: 4, actual: 0)',
      nrOfTests: 1,
      duration: expect.any(Number) as number,
    });
    expect(await log()).toEqual(['class_setup', 'setup', 'adds_again', 'teardown', 'class_teardown']);
    expect(strykerGlobal()?.activeMutant).toBeUndefined();
    // The next run is unmutated again
    expect((await runner.mutantRun(mutantRun('9'))).status).toBe(MutantRunStatus.Survived);
  });

  it('stops at the first failure unless bail is disabled', async () => {
    const { runner } = await runnerFor(['adds', 'adds_again', 'limit']);
    const bail = await runner.mutantRun(mutantRun('1'));
    expect(bail).toMatchObject({ status: MutantRunStatus.Killed, killedBy: [id('adds')], nrOfTests: 1 });
    const all = await runner.mutantRun(mutantRun('1', { disableBail: true }));
    expect(all).toMatchObject({
      status: MutantRunStatus.Killed,
      killedBy: [id('adds'), id('adds_again')],
      nrOfTests: 3,
    });
  });

  it('activates a static mutant before loading the code', async () => {
    const { runner } = await runnerFor(['limit']);
    const result = await runner.mutantRun(mutantRun('2', { mutantActivation: 'static' }));
    expect(result).toMatchObject({ status: MutantRunStatus.Killed, killedBy: [id('limit')] });
  });

  it('loads the code only once per process', async () => {
    const { runner } = await runnerFor(['adds']);
    const before = (globalThis as { initCount?: number }).initCount ?? 0;
    await runner.dryRun({ coverageAnalysis: 'off', timeout: 1, disableBail: false });
    await runner.mutantRun(mutantRun('1'));
    await runner.mutantRun(mutantRun('1'));
    expect((globalThis as { initCount?: number }).initCount).toBe(before + 1);
  });

  it('reports a timeout when the hit limit is reached', async () => {
    const { runner } = await runnerFor(['loops', 'adds']);
    const result = await runner.mutantRun(mutantRun('3', { hitLimit: 100 }));
    expect(result).toEqual({ status: MutantRunStatus.Timeout, reason: 'Hit limit reached (101/100)' });
    expect(strykerGlobal()?.hitCount).toBeUndefined();
    expect(strykerGlobal()?.hitLimit).toBeUndefined();
  });

  it('fails every test of a class whose class_setup fails, and still runs class_teardown', async () => {
    const { runner, log } = await runnerFor(['adds', 'limit']);
    const result = await runner.mutantRun(mutantRun('4', { disableBail: true }));
    expect(result).toMatchObject({
      status: MutantRunStatus.Killed,
      killedBy: [id('adds'), id('limit')],
      failureMessage: 'class_setup failed: Error: broken class_setup',
    });
    expect(await log()).toEqual(['class_setup', 'class_teardown']);
  });

  it('names other ABAP exceptions by class and text', async () => {
    const { runner } = await runnerFor(['divides']);
    const result = (await runner.dryRun({
      coverageAnalysis: 'off',
      timeout: 1,
      disableBail: false,
    })) as CompleteDryRunResult;
    expect(result.tests[0]).toMatchObject({
      status: TestStatus.Failed,
      failureMessage: 'CX_SY_ZERODIVIDE: Division by zero',
    });
  });

  it('restricts the authorizations only with authorityCheck', async () => {
    const global = globalThis as { restrictedTo?: unknown };
    delete global.restrictedTo;
    await (await runnerFor(['adds'])).runner.dryRun({ coverageAnalysis: 'off', timeout: 1, disableBail: false });
    expect(global.restrictedTo).toBeUndefined();
    await (
      await runnerFor(['adds'], { authorityCheck: true })
    ).runner.dryRun({
      coverageAnalysis: 'off',
      timeout: 1,
      disableBail: false,
    });
    expect(global.restrictedTo).toBe('empty set');
  });

  it('reports an error when the code cannot be loaded', async () => {
    const { runner } = await runnerFor(['adds']);
    const outDir = path.join(root, `out-${count - 1}`);
    writeFileSync(path.join(outDir, 'output', 'init.mjs'), 'throw new Error("runtime missing");');
    const result = await runner.dryRun({ coverageAnalysis: 'off', timeout: 1, disableBail: false });
    expect(result.status).toBe(DryRunStatus.Error);
    expect(result).toMatchObject({ errorMessage: expect.stringContaining('runtime missing') as string });
  });

  it('needs the test list of prepare', async () => {
    const runner = new AbapUnitTestRunner({ abapUnit: { outDir: path.join(root, 'missing') } } as never, logger);
    await expect(runner.init()).rejects.toThrow(/tests\.json/);
  });
});

describe('failureMessage', () => {
  const value = (v: string) => ({ get: () => v });
  it('uses msg of the assertion, with expected and actual when present', async () => {
    expect(await failureMessage({ msg: value('Expected abap_false  '), expected: value(''), actual: value('') })).toBe(
      'Expected abap_false',
    );
    expect(await failureMessage({ msg: value('Not equal'), expected: value('3'), actual: value('4') })).toBe(
      'Not equal (expected: 3, actual: 4)',
    );
  });

  it('falls back to the class name, the JS error or the value', async () => {
    class CX_OWN {
      get_text = () => Promise.reject(new Error('no text'));
    }
    expect(await failureMessage(new CX_OWN())).toBe('CX_OWN');
    expect(await failureMessage(new TypeError('x is undefined'))).toBe('TypeError: x is undefined');
    expect(await failureMessage('plain')).toBe('plain');
  });
});
