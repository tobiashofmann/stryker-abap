// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  DEFAULT_REPORTERS,
  DEFAULT_WORK_DIR,
  STRYKER_JS_MUTATORS_EXCEPT_BOOLEAN_LITERAL,
  defineAbapConfig,
  isResolvedAbapConfig,
  prepareOptionsOf,
  switchPointFiles,
} from '@abap/stryker-config';
import { STRYKER_JS_ONLY_MUTATORS, createDefaultRegistry } from '@abap/stryker-engine';
import { strykerValidationSchema } from '@abap/stryker-plugin';

const root = mkdtempSync(path.join(tmpdir(), 'abap-config-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('defineAbapConfig', () => {
  it('lets Stryker mutate only BooleanLiteral, whatever the installed instrumenter offers', async () => {
    // The list is internal to the instrumenter: loaded by URL, so a Stryker upgrade with a new mutator fails here
    const mutate = new URL('./mutators/mutate.js', import.meta.resolve('@stryker-mutator/instrumenter'));
    const { allMutators } = (await import(mutate.href)) as { allMutators: { name: string }[] };
    const names = allMutators.map((m: { name: string }) => m.name).filter((n: string) => n !== 'BooleanLiteral');
    expect([...STRYKER_JS_MUTATORS_EXCEPT_BOOLEAN_LITERAL].sort()).toEqual([...names].sort());
  });

  it('sets the bridge: TestRunner, plugins, ignorer, coverage per test, work folders', () => {
    const config = defineAbapConfig({});
    expect(config.testRunner).toBe('abap-unit');
    expect(config.coverageAnalysis).toBe('perTest');
    expect(config.reporters).toEqual(['abap-clear-text', 'progress', 'abap-html', 'abap-json']);
    expect(config.reporters).not.toBe(DEFAULT_REPORTERS);
    expect(config.plugins?.[0]).toBe('@stryker-mutator/*');
    expect(path.isAbsolute(config.plugins?.[1] ?? '')).toBe(true);
    expect(config.plugins?.[1]).toMatch(/stryker-plugin[/\\](src|dist)[/\\]index\.(ts|js)$/);
    expect(config.ignorers).toEqual(['abap-markers']);
    expect(config.ignorePatterns).toEqual(['.stryker-abap/cache', '.stryker-abap/abap', '.stryker-abap/coverage']);
    expect(config.abapUnit).toEqual({ outDir: DEFAULT_WORK_DIR });
    expect(config.abap).toEqual({ sourceDirs: ['src'], workDir: '.stryker-abap', mutators: { exclude: [] } });
  });

  it('sends ABAP globs and exclusions to the engine, never to Stryker', () => {
    const config = defineAbapConfig({
      mutate: ['src/**/*.clas.abap'],
      mutator: { excludedMutations: ['BooleanLiteral', 'AbapSideEffect.CommitRemoval'], plugins: null },
      abap: { mutators: { include: ['*'], exclude: ['StringLiteral'] }, authorityCheck: true, workDir: 'build/sa' },
    });
    expect(config.mutator?.excludedMutations).toEqual(STRYKER_JS_MUTATORS_EXCEPT_BOOLEAN_LITERAL);
    expect(config.abap.mutate).toEqual(['src/**/*.clas.abap']);
    expect(config.abap.mutators).toEqual({
      include: ['*'],
      exclude: ['StringLiteral', 'BooleanLiteral', 'AbapSideEffect.CommitRemoval'],
    });
    expect(config.abapUnit).toEqual({ outDir: 'build/sa', authorityCheck: true });
    expect(config.ignorePatterns).toEqual(['build/sa/cache', 'build/sa/abap', 'build/sa/coverage']);
  });

  it('keeps the user settings of Stryker', () => {
    const config = defineAbapConfig({
      coverageAnalysis: 'all',
      concurrency: 2,
      plugins: ['./my-reporter.js'],
      ignorers: ['abap-markers', 'other'],
      ignorePatterns: ['docs'],
      reporters: ['abap-json', 'html'],
    });
    expect(config.reporters).toEqual(['abap-json', 'html']);
    expect(config.coverageAnalysis).toBe('all');
    expect(config.concurrency).toBe(2);
    expect(config.plugins?.[0]).toBe('./my-reporter.js');
    expect(config.ignorers).toEqual(['abap-markers', 'other']);
    expect(config.ignorePatterns).toEqual([
      'docs',
      '.stryker-abap/cache',
      '.stryker-abap/abap',
      '.stryker-abap/coverage',
    ]);
  });

  it('recognizes its own result, also as a changed or serialized copy, and nothing else', () => {
    const config = defineAbapConfig({ ignorers: ['other'], abap: { workDir: 'w' } });
    expect(isResolvedAbapConfig(config)).toBe(true);
    expect(isResolvedAbapConfig({ ...config, concurrency: 2 })).toBe(true);
    expect(isResolvedAbapConfig({ ...config, abapUnit: { authorityCheck: true }, ignorers: [] })).toBe(true);
    expect(isResolvedAbapConfig({ ...config, abap: { ...config.abap, mutators: { include: ['*'] } } })).toBe(true);
    expect(isResolvedAbapConfig(JSON.parse(JSON.stringify(config)) as object)).toBe(true);
    for (const plain of [
      {},
      { testRunner: 'abap-unit', abap: { workDir: 'w', sourceDirs: ['src'] } },
      { testRunner: 'abap-unit', abapUnit: { outDir: 'w' }, ignorers: ['abap-markers'], abap: { workDir: 'w' } },
    ]) {
      expect(isResolvedAbapConfig(plain)).toBe(false);
    }
  });

  it('mutates the transpiled files with switch points of the last prepare', () => {
    const project = path.join(root, 'project');
    expect(switchPointFiles('.stryker-abap', project)).toEqual([]);
    mkdirSync(path.join(project, '.stryker-abap'), { recursive: true });
    const js = (file: string) => ({ js: { file, line: 1, column: 0 } });
    writeFileSync(
      path.join(project, '.stryker-abap', 'mapping.json'),
      JSON.stringify({
        version: 2,
        mutants: [
          js('output/project/zcl_b.clas.mjs'),
          js('output/project/zcl_a.clas.mjs'),
          js('output/project/zcl_b.clas.mjs'),
        ],
        compileErrors: [],
        ignored: [],
      }),
    );
    expect(switchPointFiles('.stryker-abap', project)).toEqual([
      '.stryker-abap/output/project/zcl_a.clas.mjs',
      '.stryker-abap/output/project/zcl_b.clas.mjs',
    ]);
  });

  it('maps the ABAP options to prepare()', () => {
    const { abap } = defineAbapConfig({
      mutate: ['src/a/**'],
      abap: {
        sourceDirs: ['src'],
        dependencyDirs: ['deps'],
        version: 'v758',
        downport: true,
        transpileConfig: 'abap_transpile.json',
        skipTests: [{ object: 'ZCL_A', class: 'ltcl', method: 'm' }],
        skipCritical: true,
        setup: { filename: 'setup.mjs', preFunction: 'setup' },
        openAbap: false,
        cache: false,
      },
    });
    expect(prepareOptionsOf(abap, '/p')).toEqual({
      projectDir: '/p',
      sourceDirs: ['src'],
      outDir: '.stryker-abap',
      mutators: { exclude: [] },
      mutate: ['src/a/**'],
      dependencyDirs: ['deps'],
      version: 'v758',
      downport: true,
      transpileConfig: 'abap_transpile.json',
      skipTests: [{ object: 'ZCL_A', class: 'ltcl', method: 'm' }],
      skipCritical: true,
      setup: { filename: 'setup.mjs', preFunction: 'setup' },
      openAbap: false,
      cache: false,
    });
  });

  it('declares every ABAP option in the schema Stryker validates against', () => {
    const schema = strykerValidationSchema as { properties: Record<string, { properties: Record<string, unknown> }> };
    expect(Object.keys(schema.properties.abap!.properties).sort()).toEqual(
      [
        'authorityCheck',
        'cache',
        'customRules',
        'dependencyDirs',
        'downport',
        'mutate',
        'mutatorPlugins',
        'mutators',
        'openAbap',
        'setup',
        'skipCritical',
        'skipTests',
        'transpileConfig',
        'version',
        'sourceDirs',
        'workDir',
      ].sort(),
    );
    expect(Object.keys(schema.properties.abapUnit!.properties).sort()).toEqual(['authorityCheck', 'outDir']);
    expect(Object.keys(schema.properties.abapClearTextReporter!.properties)).toEqual(['reportMutatorTable']);
  });
});

describe('Stryker JS mutators', () => {
  it('the engine accepts exactly those without an ABAP group as names that select nothing', () => {
    const abapGroups = new Set(
      createDefaultRegistry()
        .list()
        .map((m) => m.name),
    );
    expect([...STRYKER_JS_MUTATORS_EXCEPT_BOOLEAN_LITERAL].filter((n) => !abapGroups.has(n))).toEqual([
      ...STRYKER_JS_ONLY_MUTATORS,
    ]);
  });
});
