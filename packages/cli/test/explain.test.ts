// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAPPING_VERSION, TEST_LIST_VERSION, type MappedMutant, type MutantMapping } from '@abap/stryker-engine';
import { explainMutant } from '@abap/stryker-cli';

const SOURCE = `CLASS zcl_x IMPLEMENTATION.
  METHOD run.
    IF iv_a > iv_b.
      rv = 1.
    ENDIF.
  ENDMETHOD.
ENDCLASS.
`;

const base = {
  file: 'src/zcl_x.clas.abap',
  objectType: 'CLAS',
  objectName: 'ZCL_X',
  codeUnit: 'ZCL_X=>RUN',
} as const;

const boundary: MappedMutant = {
  ...base,
  id: 'a1b2c3d4e5f6',
  mutatorName: 'EqualityOperator',
  operator: 'GreaterThanBoundary',
  scope: 'block',
  range: { start: { line: 3, column: 13 }, end: { line: 3, column: 14 } },
  statementRange: { start: { line: 3, column: 5 }, end: { line: 3, column: 16 } },
  original: '>',
  replacement: '>=',
};

function project(withReport: boolean): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'stryker-abap-explain-'));
  mkdirSync(path.join(dir, 'src'));
  mkdirSync(path.join(dir, '.stryker-abap'));
  writeFileSync(path.join(dir, 'src', 'zcl_x.clas.abap'), SOURCE);
  const mapping: MutantMapping = {
    version: MAPPING_VERSION,
    mutants: [
      { ...boundary, js: { file: 'output/x.mjs', line: 1, column: 0 } },
      {
        ...boundary,
        id: 'a1b2c3000000',
        operator: 'GreaterThanNegation',
        replacement: '<=',
        js: { file: 'output/x.mjs', line: 2, column: 0 },
      },
    ],
    compileErrors: [],
    ignored: [
      {
        ...base,
        id: 'ffff00000000',
        mutatorName: 'BlockStatement',
        operator: 'IfBodyRemoval',
        scope: 'block',
        range: { start: { line: 4, column: 7 }, end: { line: 4, column: 14 } },
        statementRange: { start: { line: 4, column: 5 }, end: { line: 4, column: 16 } },
        original: 'rv = 1.',
        replacement: '',
        reason: 'Altcode',
      },
    ],
  };
  writeFileSync(path.join(dir, '.stryker-abap', 'mapping.json'), JSON.stringify(mapping));
  writeFileSync(
    path.join(dir, '.stryker-abap', 'tests.json'),
    JSON.stringify({
      version: TEST_LIST_VERSION,
      classes: [{ objectName: 'ZCL_X', localClass: 'ltc_x', file: 'x.mjs', methods: ['greater', 'equal'] }],
    }),
  );
  if (withReport) {
    mkdirSync(path.join(dir, 'reports', 'mutation'), { recursive: true });
    writeFileSync(
      path.join(dir, 'reports', 'mutation', 'mutation.json'),
      JSON.stringify({
        schemaVersion: '2',
        thresholds: { high: 80, low: 60 },
        files: {
          'src/zcl_x.clas.abap': {
            language: 'abap',
            source: SOURCE,
            mutants: [
              {
                id: boundary.id,
                status: 'Killed',
                killedBy: ['1'],
                coveredBy: ['0', '1'],
                location: boundary.range,
                mutatorName: 'x',
              },
            ],
          },
        },
        testFiles: {
          'src/zcl_x.clas.testclasses.abap': {
            tests: [
              { id: '0', name: 'ZCL_X: ltc_x->greater' },
              { id: '1', name: 'ZCL_X: ltc_x->equal' },
            ],
          },
        },
      }),
    );
  }
  return dir;
}

describe('stryker-abap explain', () => {
  it('shows change, status and the tests from the ABAP JSON report, for the start of an ID', async () => {
    const dir = project(true);
    expect(await explainMutant('A1B2C3D4', { projectDir: dir, workDir: '.stryker-abap' })).toBe(
      [
        'Mutant a1b2c3d4e5f6: EqualityOperator.GreaterThanBoundary in ZCL_X=>RUN',
        'src/zcl_x.clas.abap:3:13',
        '-       IF iv_a > iv_b.',
        '+       IF iv_a >= iv_b.',
        '',
        'Status: Killed',
        'Covered by 2 test(s):',
        '  ZCL_X: ltc_x->greater',
        '  ZCL_X: ltc_x->equal  (killed it)',
        `(from ${path.join('reports', 'mutation', 'mutation.json')})`,
        '',
      ].join('\n'),
    );
  });

  it('lists the tests of the object when there is no report', async () => {
    const out = await explainMutant('a1b2c3d4e5f6', { projectDir: project(false), workDir: '.stryker-abap' });
    expect(out).toContain('Add the reporter "abap-json" and run "stryker-abap run"');
    expect(out).toContain('Tests of ZCL_X (2):\n  ZCL_X: ltc_x->greater\n  ZCL_X: ltc_x->equal\n');
  });

  it('shows the reason of an ignored mutant', async () => {
    const out = await explainMutant('ffff', { projectDir: project(true), workDir: '.stryker-abap' });
    expect(out).toContain('Mutant ffff00000000: BlockStatement.IfBodyRemoval in ZCL_X=>RUN\n');
    expect(out).toContain('-         rv = 1.\n+\n');
    expect(out).toContain('Status: Ignored (Altcode)');
  });

  it('asks for more of an ID that fits several mutants and fails for unknown ones', async () => {
    const dir = project(true);
    await expect(explainMutant('a1b2c3', { projectDir: dir, workDir: '.stryker-abap' })).rejects.toThrow(
      '"a1b2c3" fits 2 mutants; give more of the ID:\n  a1b2c3d4e5f6 EqualityOperator.GreaterThanBoundary in ZCL_X=>RUN\n  a1b2c3000000',
    );
    await expect(explainMutant('0000', { projectDir: dir, workDir: '.stryker-abap' })).rejects.toThrow(
      'No mutant with the ID "0000"',
    );
    await expect(explainMutant('a', { projectDir: dir, workDir: 'none' })).rejects.toThrow(
      'run "stryker-abap prepare" or "stryker-abap run" first',
    );
  });
});
