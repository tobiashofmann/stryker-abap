// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { lineCoverage, prepare, transpileIssues } from '@abap/stryker-pipeline';

const root = mkdtempSync(path.join(tmpdir(), 'broken-objects-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** A class with one mutation; `type` is the type of an attribute, `body` extra code. */
const cls = (name: string, type = 'i', body = '') => `CLASS ${name} DEFINITION PUBLIC.
  PUBLIC SECTION.
    DATA mv TYPE ${type}.
    CLASS-METHODS run IMPORTING iv TYPE i RETURNING VALUE(rv) TYPE i.
ENDCLASS.
CLASS ${name} IMPLEMENTATION.
  METHOD run.
    ${body}
    rv = iv + 1.
  ENDMETHOD.
ENDCLASS.
`;

let count = 0;
function project(files: Record<string, string>) {
  const projectDir = path.join(root, `p${String(count++)}`);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(projectDir, file)), { recursive: true });
    writeFileSync(path.join(projectDir, file), content);
  }
  // The runtime is resolved from the output folder, as in a real project
  symlinkSync(fileURLToPath(new URL('../../../node_modules', import.meta.url)), path.join(projectDir, 'node_modules'));
  return { projectDir, sourceDirs: ['src'], openAbap: false as const, variantWorkers: 1 };
}
const objects = (files: readonly { readonly file: string }[]) => [...new Set(files.map((m) => m.file))].sort();

describe('transpileIssues', () => {
  it('reads rule, message, file and line of each issue', () => {
    const output = [
      '/x/bundle.js:1',
      'Error: check_syntax, Class zcl_a not found, zcl_new.clas.abap:7',
      'unknown_types, Variable "MO" contains unknown: REF, unable to resolve cl_salv, #ns#cl_x.clas.locals_imp.abap:3',
      '    at Transpiler.validate (/x/bundle.js:143161:19)',
    ].join('\n');
    expect(transpileIssues(output)).toEqual([
      { file: 'zcl_new.clas.abap', line: 7, message: 'check_syntax: Class zcl_a not found' },
      {
        file: '#ns#cl_x.clas.locals_imp.abap',
        line: 3,
        message: 'unknown_types: Variable "MO" contains unknown: REF, unable to resolve cl_salv',
      },
    ]);
  });

  it('reads long lines without excessive backtracking', { timeout: 2_000 }, () => {
    expect(transpileIssues('a, , ' + '!.'.repeat(200_000))).toEqual([]);
    expect(transpileIssues('\n'.repeat(200_000))).toEqual([]);
  });
});

describe('objects that cannot be built', () => {
  it('are left out with a warning, also those that use them, and the rest is built', { timeout: 60_000 }, async () => {
    const options = project({
      'src/zcl_good.clas.abap': cls('zcl_good'),
      'src/zcl_missing.clas.abap': cls('zcl_missing', 'i', 'zcl_other_package=>run( 1 ).'),
      'src/zcl_std.clas.abap': cls('zcl_std', 'REF TO cl_salv_table'),
      'src/zcl_user.clas.abap': cls('zcl_user', 'i', 'zcl_std=>run( 1 ).'),
    });
    const [result, coverage] = await Promise.all([
      prepare(options),
      lineCoverage({ ...options, outDir: 'cov', htmlDir: false }),
    ]);
    expect(objects(result.mapping.mutants)).toEqual(['src/zcl_good.clas.abap']);
    expect(result.warnings).toHaveLength(3);
    for (const [name, reason] of [
      ['MISSING', 'zcl_other_package'],
      ['STD', 'cl_salv_table'],
      ['USER', 'zcl_std'],
    ]) {
      expect(result.warnings).toContainEqual(
        expect.stringMatching(new RegExp(`^CLAS ZCL_${name!} is left out .*${reason!}`, 'i')),
      );
    }
    expect(coverage.skipped.map((s) => s.key).sort()).toEqual(['zcl_missing.clas', 'zcl_std.clas', 'zcl_user.clas']);
    expect(objects(coverage.files)).toEqual(['src/zcl_good.clas.abap']);
  });

  it('stop the build when nothing is left to test', { timeout: 60_000 }, async () => {
    const options = project({ 'src/zcl_std.clas.abap': cls('zcl_std', 'REF TO cl_salv_table') });
    await expect(prepare(options)).rejects.toThrow(/nothing is left to test:\n.*cl_salv_table/i);
  });

  it('stop the build when they are dependencies', { timeout: 60_000 }, async () => {
    const options = project({
      'src/zcl_good.clas.abap': cls('zcl_good'),
      'dep/zcl_std.clas.abap': cls('zcl_std', 'REF TO cl_salv_table'),
    });
    await expect(prepare({ ...options, dependencyDirs: ['dep'] })).rejects.toThrow(/Transpiling failed/);
  });
});

describe('abap.version', () => {
  it('decides which syntax can be mutated', { timeout: 60_000 }, async () => {
    // RETURN with a value exists since 7.58
    const options = project({
      'src/zcl_old.clas.abap': cls('zcl_old'),
      'src/zcl_new.clas.abap': cls('zcl_new', 'i', 'IF iv = 5. RETURN iv. ENDIF.'),
    });
    const old = await prepare(options);
    expect(objects(old.mapping.mutants)).toEqual(['src/zcl_old.clas.abap']);
    expect(old.warnings).toEqual([
      'CLAS ZCL_NEW is not mutated: no valid ABAP in version v757 at zcl_new.clas.abap:8; for newer syntax set abap.version',
    ]);
    const current = await prepare({ ...options, version: 'v758' });
    expect(current.reused).toBe(false);
    expect(current.warnings).toEqual([]);
    expect(objects(current.mapping.mutants)).toEqual(['src/zcl_new.clas.abap', 'src/zcl_old.clas.abap']);
  });
});

describe('a mutant only the transpiler rejects', () => {
  const becomesCompileError = async (downport: boolean) => {
    // "Never true" is IS INITIAL AND IS NOT INITIAL, which the transpiler refuses for a secondary key
    const loop = `TYPES: BEGIN OF ty, a TYPE i, END OF ty.
    DATA lt TYPE STANDARD TABLE OF ty WITH DEFAULT KEY WITH NON-UNIQUE SORTED KEY k COMPONENTS a.
    DATA ls TYPE ty.
    LOOP AT lt INTO ls USING KEY k WHERE a = iv.
      rv = ls-a.
    ENDLOOP.`;
    const options = project({
      'src/zcl_loop.clas.abap': cls('zcl_loop', 'i', loop),
      'src/zcl_user.clas.abap': cls('zcl_user', 'i', 'zcl_loop=>run( 1 ).'),
    });
    const result = await prepare({ ...options, downport });
    expect(result.warnings).toEqual([]);
    expect(objects(result.mapping.mutants)).toEqual(['src/zcl_loop.clas.abap', 'src/zcl_user.clas.abap']);
    expect(result.mapping.compileErrors.map((e) => `${e.operator}: ${e.reason}`)).toEqual([
      expect.stringMatching(/^LoopWhereConditionToFalse: check_syntax: Loop, key check with IS INITIAL/),
      expect.stringMatching(/^EqualityNegation: check_syntax Loop, WHERE cannot be optimized/),
    ]);
  };

  it.each([false, true])(
    'becomes a compile error, its object is still tested (downport: %s)',
    becomesCompileError,
    60_000,
  );
});

describe('an object that several folders have', () => {
  it('is not one of a folder inside the source folder', { timeout: 60_000 }, async () => {
    const options = project({
      'src/zcl_own.clas.abap': cls('zcl_own', 'i', 'zcl_open=>run( 1 ).'),
      'src/.cache/open-abap/src/zcl_open.clas.abap': cls('zcl_open'),
    });
    const { skipped, files } = await lineCoverage({
      ...options,
      openAbap: { dir: path.join(options.projectDir, 'src/.cache/open-abap') },
      outDir: '.cov',
      htmlDir: false,
    });
    expect(skipped).toEqual([]);
    expect(objects(files)).toContain('src/zcl_own.clas.abap');
  });

  it(
    'is not hidden by folders with its name, like src/abap of open-abap the type group ABAP',
    { timeout: 60_000 },
    async () => {
      const options = project({
        'src/zcl_dep/zcl_x.clas.abap': cls('zcl_x', 'i', 'zcl_dep=>run( 1 ).'),
        'deps/zcl_dep/zcl_dep.clas.abap': cls('zcl_dep'),
      });
      const result = await prepare({ ...options, dependencyDirs: ['deps'] });
      expect(result.warnings).toEqual([]);
      expect(objects(result.mapping.mutants)).toEqual(['src/zcl_dep/zcl_x.clas.abap']);
    },
  );

  it('comes from the project, then from the dependencies, never mixed', { timeout: 60_000 }, async () => {
    const tests = (name: string) => `CLASS ${name} DEFINITION FOR TESTING RISK LEVEL HARMLESS DURATION SHORT.
  PRIVATE SECTION.
    METHODS run FOR TESTING.
ENDCLASS.
CLASS ${name} IMPLEMENTATION.
  METHOD run.
  ENDMETHOD.
ENDCLASS.
`;
    const options = project({
      'src/zcl_own.clas.abap': cls('zcl_own', 'i', 'zcl_dep=>run( 1 ).'),
      'dep/ZCL_OWN.clas.testclasses.abap': tests('ltcl_dep'),
      'dep/zcl_dep.clas.abap': cls('zcl_dep'),
      'open-abap/src/zcl_own.clas.abap': cls('zcl_own'),
      'open-abap/src/zcl_own.clas.testclasses.abap': tests('ltcl_open'),
      'open-abap/src/zcl_dep.clas.abap': cls('zcl_dep'),
      'open-abap/src/zcl_dep.clas.testclasses.abap': tests('ltcl_open'),
      'open-abap/src/zcl_open.clas.abap': cls('zcl_open'),
    });
    const { warnings, testList, outputDir } = await prepare({
      ...options,
      dependencyDirs: ['dep'],
      openAbap: { dir: path.join(options.projectDir, 'open-abap') },
    });
    expect(warnings).toEqual([]);
    expect(testList.classes).toEqual([]);
    const built = readdirSync(outputDir, { recursive: true, encoding: 'utf8' }).map((f) => path.basename(f));
    expect(built.filter((f) => /^zcl_(own|dep|open)\..*\.mjs$/.test(f)).sort()).toEqual([
      'zcl_dep.clas.mjs',
      'zcl_open.clas.mjs',
      'zcl_own.clas.mjs',
    ]);
  });
});

describe('a mutant the transpiler makes invalid JavaScript of', () => {
  // The transpiler writes the dynamic name of a component into the code as it is
  const read = (name: string) => `TYPES: BEGIN OF ty, a TYPE i, b TYPE i, END OF ty.
    DATA lt TYPE STANDARD TABLE OF ty WITH DEFAULT KEY.
    DATA ls TYPE ty.
    READ TABLE lt INTO ls WITH KEY (${name}) = iv ('B') = iv.`;
  const rules = JSON.stringify({
    rules: ['A', 'B'].map((name) => ({
      name: `NoName${name}`,
      match: { expression: 'Constant', pattern: `'${name}'` },
      action: { type: 'replace', with: "''" },
    })),
  });

  it.each([false, true])(
    'becomes a compile error, the rest is tested (downport: %s)',
    async (downport) => {
      const options = project({
        'src/zcl_read.clas.abap': cls('zcl_read', 'i', read("'A'")),
        'src/zcl_user.clas.abap': cls('zcl_user', 'i', 'zcl_read=>run( 1 ).'),
        'rules.json': rules,
      });
      const result = await prepare({ ...options, downport, customRules: ['rules.json'] });
      expect(result.warnings).toEqual([]);
      expect(objects(result.mapping.mutants)).toEqual(['src/zcl_read.clas.abap', 'src/zcl_user.clas.abap']);
      expect(result.mapping.compileErrors.map((e) => `${e.mutatorName}: ${e.reason}`).sort()).toEqual([
        expect.stringMatching(/^NoNameA: no valid JavaScript: /),
        expect.stringMatching(/^NoNameB: no valid JavaScript: /),
      ]);
    },
    60_000,
  );

  it('does not hide an error in the original code: its object is left out', { timeout: 60_000 }, async () => {
    const options = project({
      'src/zcl_good.clas.abap': cls('zcl_good'),
      'src/zcl_read.clas.abap': cls('zcl_read', 'i', read("''")),
    });
    const result = await prepare(options);
    expect(objects(result.mapping.mutants)).toEqual(['src/zcl_good.clas.abap']);
    expect(result.warnings).toEqual([expect.stringMatching(/^CLAS ZCL_READ is left out .*no valid JavaScript/)]);
    expect(existsSync(path.join(result.outputDir, 'project/zcl_read.clas.mjs'))).toBe(false);
  });
});

describe('JavaScript in ABAP (WRITE @KERNEL)', () => {
  it('stays in one piece: only the whole method body is switched', { timeout: 60_000 }, async () => {
    const js = `WRITE '@KERNEL try {'.
    WRITE '@KERNEL   rv.set(iv.get() + 1);'.
    WRITE '@KERNEL } catch (e) {'.
    WRITE '@KERNEL }'.`;
    const result = await prepare(project({ 'src/zcl_js.clas.abap': cls('zcl_js', 'i', js) }));
    expect(result.mapping.mutants.map((m) => m.operator)).toEqual(['MethodBodyRemoval']);
  });
});
