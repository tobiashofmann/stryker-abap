// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { TEST_LIST_VERSION, type MutantMapping } from '@abap/stryker-engine';
import type { PrepareOptions, PrepareResult } from '@abap/stryker-pipeline';
import type { StrykerOptions } from '@stryker-mutator/api/core';
import { createProgram, loadConfig } from '@abap/stryker-cli';
import { defineAbapConfig } from '@abap/stryker-config';

const root = mkdtempSync(path.join(tmpdir(), 'stryker-abap-cli-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

function projectWith(files: Record<string, string>): string {
  const dir = path.join(root, `p-${Math.random().toString(16).slice(2)}`);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), content);
  }
  return dir;
}

const mutant = (file: string) => ({ js: { file, line: 1, column: 0 } }) as MutantMapping['mutants'][number];

/** A prepare that writes mapping.json like the real one and records its options. */
function fakePrepare(mutants: MutantMapping['mutants'], calls: PrepareOptions[], extra: Partial<PrepareResult> = {}) {
  return (options: PrepareOptions): Promise<PrepareResult> => {
    calls.push(options);
    const outDir = path.join(options.projectDir!, options.outDir!);
    const mapping: MutantMapping = { version: 2, mutants, compileErrors: [], ignored: [] };
    mkdirSync(outDir, { recursive: true });
    writeFileSync(path.join(outDir, 'mapping.json'), JSON.stringify(mapping));
    return Promise.resolve({
      mapping,
      testList: { version: TEST_LIST_VERSION, classes: [{ methods: ['a', 'b'] }] },
      warnings: ["no mutator named 'x'"],
      reused: false,
      timings: [{ stage: 'transpile', ms: 1500 }],
      buildTimings: [{ stage: 'transpile', ms: 1500 }],
      ...extra,
    } as unknown as PrepareResult);
  };
}

async function cli(
  cwd: string,
  args: string[],
  mutants = [mutant('output/project/zcl_x.clas.mjs')],
  extra: Partial<PrepareResult> = {},
) {
  let out = '';
  const prepared: PrepareOptions[] = [];
  const stryker: Partial<StrykerOptions>[] = [];
  const program = createProgram({
    cwd,
    write: (text) => (out += text),
    prepare: fakePrepare(mutants, prepared, extra),
    runStryker: (options) => {
      stryker.push(options);
      return Promise.resolve();
    },
  });
  program.exitOverride();
  await program.parseAsync(args, { from: 'user' });
  return { out, prepared, stryker };
}

const JSON_CONFIG = JSON.stringify({
  concurrency: 2,
  mutate: ['src/**/*.clas.abap'],
  abap: { dependencyDirs: ['deps'], authorityCheck: true },
});

describe('stryker-abap prepare', () => {
  it('builds with the ABAP options of the config and reports what it built', async () => {
    const dir = projectWith({ 'stryker.config.json': JSON_CONFIG });
    const { out, prepared, stryker } = await cli(dir, ['prepare']);
    expect(prepared).toEqual([
      {
        projectDir: dir,
        sourceDirs: ['src'],
        outDir: '.stryker-abap',
        mutators: { exclude: [] },
        mutate: ['src/**/*.clas.abap'],
        dependencyDirs: ['deps'],
      },
    ]);
    expect(out).toMatch(
      /^stryker-abap: warning: no mutator named .x.\nstryker-abap: 1 mutants, 0 compile errors, 0 ignored, 2 tests, prepared in \d+\.\d+ s\n$/,
    );
    expect(stryker).toEqual([]);
  });

  it('builds anew with --no-cache and says when it reused the build', async () => {
    const dir = projectWith({ 'stryker.config.json': JSON_CONFIG });
    const { prepared } = await cli(dir, ['prepare', '--no-cache']);
    expect(prepared[0]).toMatchObject({ cache: false });
    const reused = await cli(dir, ['prepare'], undefined, {
      reused: true,
      timings: [{ stage: 'cache check (reused)', ms: 40 }],
    });
    expect(reused.prepared[0]).not.toHaveProperty('cache');
    expect(reused.out).toMatch(/2 tests, reused the unchanged build in 0\.\d\d s \(--no-cache builds anew\)\n$/);
  });

  it('prints the stages with --timings; for a reused build those of the build it reused', async () => {
    const dir = projectWith({ 'stryker.config.json': JSON_CONFIG });
    const built = await cli(dir, ['prepare', '--timings'], undefined, {
      timings: [
        { stage: 'schemata and syntax check', ms: 3000 },
        { stage: 'transpile', ms: 1000 },
      ],
    });
    expect(built.out).toContain(
      'stryker-abap: prepare stages:\n' +
        '  schemata and syntax check     3.0 s  75 %\n' +
        '  transpile                     1.0 s  25 %\n' +
        '  total                         4.0 s\n',
    );
    const reused = await cli(dir, ['prepare', '--timings'], undefined, {
      reused: true,
      timings: [{ stage: 'cache check (reused)', ms: 40 }],
      buildTimings: [{ stage: 'transpile', ms: 1000 }],
    });
    expect(reused.out).toContain('stryker-abap: prepare stages of the reused build:\n  transpile     1.0 s  100 %\n');
  });

  it('uses the defaults without a config file and says so', async () => {
    const dir = projectWith({ 'src/zcl_x.clas.abap': '' });
    const { out, prepared } = await cli(dir, ['prepare']);
    expect(prepared).toEqual([
      { projectDir: dir, sourceDirs: ['src'], outDir: '.stryker-abap', mutators: { exclude: [] } },
    ]);
    expect(out).toMatch(/^stryker-abap: no config file, using the defaults \(ABAP code in src\)\n/);
  });

  it('fails without a config file and without the default source folder, or when the given file is missing', async () => {
    await expect(cli(projectWith({ 'abap/zcl_x.clas.abap': '' }), ['prepare'])).rejects.toThrow(
      /No Stryker config found in .*, and no folder src for the defaults\. .*abap\.sourceDirs/,
    );
    await expect(cli(projectWith({}), ['prepare', '--config', 'nope.mjs'])).rejects.toThrow('nope.mjs not found');
  });
});

describe('stryker-abap run', () => {
  it('prepares, then runs Stryker on the transpiled files with switch points', async () => {
    const dir = projectWith({ 'stryker.config.json': JSON_CONFIG });
    const { prepared, stryker } = await cli(dir, ['run']);
    expect(prepared).toHaveLength(1);
    expect(stryker).toHaveLength(1);
    const options = stryker[0]!;
    expect(options.configFile).toBe(path.join(dir, 'stryker.config.json'));
    expect(options.mutate).toEqual(['.stryker-abap/output/project/zcl_x.clas.mjs']);
    expect(options.testRunner).toBe('abap-unit');
    expect(options.concurrency).toBe(2);
    expect(options.abapUnit).toEqual({ outDir: '.stryker-abap', authorityCheck: true });
  });

  it('starts Stryker with the defaults and no config file when the project has none', async () => {
    const { stryker } = await cli(projectWith({ 'src/zcl_x.clas.abap': '' }), ['run']);
    expect(stryker).toHaveLength(1);
    expect(stryker[0]).not.toHaveProperty('configFile');
    expect(stryker[0]).toMatchObject({
      testRunner: 'abap-unit',
      reporters: ['abap-clear-text', 'progress', 'abap-html', 'abap-json'],
      mutate: ['.stryker-abap/output/project/zcl_x.clas.mjs'],
    });
  });

  it('reports the time of prepare and Stryker', async () => {
    const dir = projectWith({ 'stryker.config.json': JSON_CONFIG });
    const { out } = await cli(dir, ['run']);
    expect(out).toMatch(/\nstryker-abap: prepare \d+\.\d+ s, Stryker \d+\.\d+ s, total \d+\.\d+ s\n$/);
  });

  it('fails without mutants and removes the reports of the last run', async () => {
    const html = 'reports/mutation/mutation.html';
    const dir = projectWith({
      'stryker.config.json': JSON.stringify({
        ...(JSON.parse(JSON_CONFIG) as object),
        abapJsonReporter: { fileName: 'out/abap.json' },
      }),
      'out/abap.json': '{}',
      [html]: '',
    });
    await expect(cli(dir, ['run'], [])).rejects.toThrow('No mutants in src, nothing was tested. Check abap.sourceDirs');
    expect([html, 'out/abap.json'].filter((file) => existsSync(path.join(dir, file)))).toEqual([]);
  });

  it('leaves the files of reporters that are not enabled alone', async () => {
    const html = 'reports/mutation/mutation.html';
    const dir = projectWith({ 'stryker.config.json': JSON.stringify({ reporters: ['html'] }), [html]: '' });
    await expect(cli(dir, ['run'], [])).rejects.toThrow('No mutants in src');
    expect(existsSync(path.join(dir, html))).toBe(true);
  });

  it('takes a config file written with defineAbapConfig as it is', async () => {
    const resolved = defineAbapConfig({ mutate: ['abap/a/**'], abap: { workDir: 'w', sourceDirs: ['abap'] } });
    const dir = projectWith({ 'custom.mjs': `export default ${JSON.stringify({ ...resolved, concurrency: 3 })};` });
    const loaded = await loadConfig(dir, 'custom.mjs');
    expect(loaded.config).toEqual({ ...resolved, concurrency: 3 });
    const { prepared } = await cli(dir, ['prepare', '-c', 'custom.mjs']);
    expect(prepared[0]).toMatchObject({ outDir: 'w', sourceDirs: ['abap'], mutate: ['abap/a/**'] });
  });

  it('does not resolve a result of defineAbapConfig again that was changed afterwards', async () => {
    const changed = { ...defineAbapConfig({ mutate: ['src/a/**'] }), abapUnit: { authorityCheck: true } };
    const dir = projectWith({ 'stryker.config.json': JSON.stringify(changed) });
    const { config } = await loadConfig(dir);
    expect(config.abap.mutate).toEqual(['src/a/**']);
    expect(config.abap.mutators).toEqual({ exclude: [] });
  });

  it('resolves and checks a plain config that sets testRunner and abap.workDir itself', async () => {
    const plain = (abap: object) =>
      projectWith({ 'stryker.config.json': JSON.stringify({ testRunner: 'abap-unit', abap }) });
    const { prepared, stryker } = await cli(plain({ workDir: '.out' }), ['run']);
    expect(prepared[0]).toMatchObject({ outDir: '.out', sourceDirs: ['src'], mutators: { exclude: [] } });
    expect(stryker[0]).toMatchObject({ abapUnit: { outDir: '.out' }, ignorers: ['abap-markers'] });
    await expect(cli(plain({ workDir: '.out', sourceDirs: ['src'], mutator: {} }), ['prepare'])).rejects.toThrow(
      /Invalid stryker-abap config:\n.*mutator/,
    );
  });
});

describe('incremental file', () => {
  const incremental = JSON.stringify({
    files: {
      '.stryker-abap/output/project/zcl_x.clas.mjs': {
        source: 'if (true /*stryker-abap:aaaaaaaaaaaa*/) {}',
        mutants: [
          {
            mutatorName: 'BooleanLiteral',
            location: { start: { line: 1, column: 5 }, end: { line: 1, column: 9 } },
          },
        ],
      },
    },
  });
  const current = [{ ...mutant('output/project/zcl_x.clas.mjs'), id: 'bbbbbbbbbbbb' }] as MutantMapping['mutants'];

  it('drops results of changed mutants also without incremental in the config (stryker run --incremental later)', async () => {
    const dir = projectWith({ 'stryker.config.json': JSON_CONFIG, 'reports/stryker-incremental.json': incremental });
    const { out } = await cli(dir, ['prepare'], current);
    expect(out).toContain(
      'stryker-abap: incremental: 1 result of changed ABAP mutants dropped, Stryker tests them again',
    );
  });

  it('leaves the file alone with force', async () => {
    const config = JSON.stringify({ ...(JSON.parse(JSON_CONFIG) as object), force: true });
    const dir = projectWith({ 'stryker.config.json': config, 'reports/stryker-incremental.json': incremental });
    const { out } = await cli(dir, ['prepare'], current);
    expect(out).not.toContain('incremental');
  });
});

describe('stryker-abap run --since', () => {
  const incremental = '{"files":{}}';
  function repository(): string {
    const dir = projectWith({
      'stryker.config.json': JSON.stringify({ ...(JSON.parse(JSON_CONFIG) as object), incremental: true }),
      'src/zcl_x.clas.abap': 'a\n',
      'reports/stryker-incremental.json': incremental,
    });
    const git = (...args: string[]) =>
      execFileSync(
        'git',
        ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...args],
        { cwd: dir },
      );
    git('init', '-q', '-b', 'main');
    git('add', '-A');
    git('commit', '-qm', 'x');
    return dir;
  }

  it('hands the changes to prepare and leaves the incremental results alone', async () => {
    const dir = repository();
    writeFileSync(path.join(dir, 'src/zcl_x.clas.abap'), 'b\n');
    const { out, prepared, stryker } = await cli(dir, ['run', '--since', 'main']);
    expect(out).toContain('stryker-abap: since main: 1 changed ABAP file\n');
    expect(out).not.toContain('dropped');
    expect(prepared[0]!.changes).toEqual(new Map([['src/zcl_x.clas.abap', [{ first: 1, last: 1 }]]]));
    expect(prepared[0]!.mutate).toEqual(['src/**/*.clas.abap']);
    expect(stryker[0]).toMatchObject({ incremental: false });
  });

  it('succeeds when the changes have no mutants', async () => {
    const dir = repository();
    writeFileSync(path.join(dir, 'src/zcl_x.clas.abap'), 'b\n');
    const { out, stryker } = await cli(dir, ['run', '--since', 'main'], []);
    expect(stryker).toEqual([]);
    expect(out).toContain('no mutants, nothing to test');
  });

  it('builds nothing without ABAP changes', async () => {
    const { out, prepared, stryker } = await cli(repository(), ['run', '--since', 'main']);
    expect(out).toBe('stryker-abap: since main: 0 changed ABAP files\nstryker-abap: nothing to test\n');
    expect(prepared).toEqual([]);
    expect(stryker).toEqual([]);
  });
});

describe('stryker-abap coverage', () => {
  it('measures line coverage with the ABAP options of the config and prints it per file', async () => {
    const dir = projectWith({ 'stryker.config.json': JSON_CONFIG });
    const calls: unknown[] = [];
    let out = '';
    const program = createProgram({
      cwd: dir,
      write: (text) => (out += text),
      lineCoverage: (options) => {
        calls.push(options);
        return Promise.resolve({
          reportFile: path.join(dir, 'reports/coverage/lcov.info'),
          files: [
            {
              file: 'src/zcl_a.clas.abap',
              lines: new Map([
                [3, 1],
                [4, 0],
                [5, 2],
                [6, 1],
              ]),
            },
            { file: 'src/zcl_b.clas.abap', lines: new Map([[1, 0]]) },
          ],
          skipped: [{ key: 'zcl_new.clas', reason: 'check_syntax: Class zcl_a not found' }],
          failedRuns: [{ object: 'ZCL_B', output: '1 failed, 3 run' }],
        });
      },
    });
    program.exitOverride();
    await program.parseAsync(['coverage', '-o', 'out/lcov.info', '--no-html'], { from: 'user' });
    expect(calls).toEqual([
      expect.objectContaining({
        projectDir: dir,
        sourceDirs: ['src'],
        authorityCheck: true,
        reportFile: 'out/lcov.info',
        htmlDir: false,
      }),
    ]);
    expect(out).toBe(
      'stryker-abap: warning: CLAS ZCL_NEW is left out, it cannot be transpiled: check_syntax: Class zcl_a not found\n' +
        'stryker-abap: warning: the tests of ZCL_B failed; their coverage still counts:\n1 failed, 3 run\n' +
        'stryker-abap: line coverage:\n' +
        '  src/zcl_a.clas.abap        3/4 lines   75.0 %\n' +
        '  src/zcl_b.clas.abap        0/1 lines    0.0 %\n' +
        '  All files                  3/5 lines   60.0 %\n' +
        'stryker-abap: line coverage written to reports/coverage/lcov.info\n',
    );
  });
});
