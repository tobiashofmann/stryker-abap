// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { prepare } from '@abap/stryker-pipeline';
import { readTranspileConfig } from '../src/transpile-config.js';

const root = mkdtempSync(path.join(tmpdir(), 'transpile-config-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

let count = 0;
function project(files: Record<string, string>): string {
  const dir = path.join(root, `p${String(count++)}`);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), content);
  }
  return dir;
}

describe('readTranspileConfig', () => {
  it('takes over filters, skipped tests, setup and options, but none that stryker-abap sets itself', async () => {
    const skip = [{ object: 'ZCL_A', class: 'ltcl', method: 'm' }];
    const dir = project({
      'test/abap_transpile.json': JSON.stringify({
        input_filter: ['src/ZCL_A', 'zcl_b'],
        exclude_filter: ['\\.testclasses\\.'],
        output_folder: 'out',
        options: {
          unknownTypes: 'runtimeError',
          ignoreSyntaxCheck: true,
          addFilenames: false,
          skip,
          setup: { filename: '../setup.mjs', preFunction: 'setup' },
        },
      }),
    });
    const config = await readTranspileConfig(dir, 'test/abap_transpile.json');
    expect(config.options).toEqual({ unknownTypes: 'runtimeError' });
    expect(config.skip).toEqual(skip);
    expect(config.setup).toEqual({ filename: path.join(dir, 'setup.mjs'), preFunction: 'setup' });
    const files = ['src/zcl_a.clas.abap', 'src/zcl_a.clas.testclasses.abap', 'src/zcl_c.clas.abap'];
    expect(files.filter((f) => config.isIncluded(path.join(dir, f)))).toEqual(['src/zcl_a.clas.abap']);
  });

  it('keeps every file without filters and without a config', async () => {
    const dir = project({ 'abap_transpile.json': '{}' });
    for (const file of [undefined, 'abap_transpile.json']) {
      const config = await readTranspileConfig(dir, file);
      expect(config.isIncluded('/p/src/zcl_a.clas.abap')).toBe(true);
      expect(config).toMatchObject({ options: {}, skip: [] });
      expect(config.setup).toBeUndefined();
    }
  });

  it('names a missing or broken file', async () => {
    const dir = project({ 'broken.json': '{' });
    await expect(readTranspileConfig(dir, 'none.json')).rejects.toThrow(
      /abap\.transpileConfig: .*none\.json not found/,
    );
    await expect(readTranspileConfig(dir, 'broken.json')).rejects.toThrow(/broken\.json is no valid JSON/);
  });
});

const cls = (name: string, body: string, definition = '') => `CLASS ${name} DEFINITION PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS run IMPORTING iv TYPE i RETURNING VALUE(rv) TYPE i ${definition}.
ENDCLASS.
CLASS ${name} IMPLEMENTATION.
  METHOD run.
    ${body}
    rv = iv + 1.
  ENDMETHOD.
ENDCLASS.
`;
const testClass = (name: string, riskLevel: string, methods: string[]) => `CLASS ${name} DEFINITION FOR TESTING
  DURATION SHORT RISK LEVEL ${riskLevel} FINAL.
  PRIVATE SECTION.
${methods.map((m) => `    METHODS ${m} FOR TESTING.`).join('\n')}
ENDCLASS.
CLASS ${name} IMPLEMENTATION.
${methods.map((m) => `  METHOD ${m}.\n    zcl_a=>run( 1 ).\n  ENDMETHOD.`).join('\n')}
ENDCLASS.
`;
const exception = (name: string, parent: string) =>
  `CLASS ${name} DEFINITION PUBLIC${parent}.\nENDCLASS.\nCLASS ${name} IMPLEMENTATION.\nENDCLASS.\n`;

describe('prepare() with the settings of a project', () => {
  it('mutates code that uses filtered classes and exceptions of open-abap, without skipped tests', async () => {
    const projectDir = project({
      'src/zcl_a.clas.abap': cls(
        'zcl_a',
        `DATA lo TYPE REF TO zcl_filtered.
    IF iv = 0.
      RAISE EXCEPTION TYPE zcx_own.
    ENDIF.
    IF lo IS BOUND.
      lo->run( 1 ).
    ENDIF.`,
        'RAISING zcx_own',
      ),
      'src/zcl_a.clas.testclasses.abap':
        testClass('ltcl_a', 'HARMLESS', ['runs', 'skipped', 'skipped_too']) +
        testClass('ltcl_critical', 'CRITICAL', ['writes']),
      'src/zcx_own.clas.abap': exception('zcx_own', ' INHERITING FROM cx_static_check'),
      'src/zcl_filtered.clas.abap': cls('zcl_filtered', ''),
      'abap_transpile.json': JSON.stringify({
        exclude_filter: ['zcl_filtered'],
        options: { unknownTypes: 'runtimeError', skip: [{ object: 'ZCL_A', class: 'ltcl_a', method: 'skipped' }] },
      }),
      'open-abap/src/cx_root.clas.abap': exception('cx_root', ''),
      'open-abap/src/cx_static_check.clas.abap': exception('cx_static_check', ' INHERITING FROM cx_root'),
    });
    symlinkSync(
      fileURLToPath(new URL('../../../node_modules', import.meta.url)),
      path.join(projectDir, 'node_modules'),
    );
    const options = {
      projectDir,
      sourceDirs: ['src'],
      openAbap: { dir: path.join(projectDir, 'open-abap') },
      variantWorkers: 1,
      transpileConfig: 'abap_transpile.json',
      skipTests: [{ object: 'ZCL_A', class: 'ltcl_a', method: 'skipped_too' }],
      skipCritical: true,
    };
    const { mapping, warnings, testList } = await prepare(options);
    expect(warnings).toEqual([]);
    expect(new Set(mapping.mutants.map((m) => m.file))).toEqual(new Set(['src/zcl_a.clas.abap']));
    expect(testList.classes.map((c) => [c.localClass, c.methods])).toEqual([['ltcl_a', ['runs']]]);
  }, 60_000);
});
