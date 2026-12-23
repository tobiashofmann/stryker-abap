// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { createRequire } from 'node:module';
import path from 'node:path';
import { Ajv } from 'ajv';
import type { schema } from '@stryker-mutator/api/core';
import { calculateMutationTestMetrics } from 'mutation-testing-metrics';
import { describe, expect, it } from 'vitest';
import { MAPPING_VERSION, TEST_LIST_VERSION, type MutantMapping, type TestList } from '@abap/stryker-engine';
import { ABAP_LANGUAGE, descriptionOf, mutatorNameOf, toAbapReport, type AbapReportInput } from '@abap/stryker-plugin';

const ROOT = path.resolve('/project');
const JS = '.stryker-abap/output/project/zcl_x.clas.mjs';
const ABAP = 'src/zcl_x.clas.abap';
const TESTS_ABAP = 'src/zcl_x.clas.testclasses.abap';
const SOURCES: Record<string, string> = {
  [ABAP]: 'CLASS zcl_x IMPLEMENTATION.\n  METHOD run.\n    IF a > b.\n    ENDIF.\n  ENDMETHOD.\nENDCLASS.\n',
  [TESTS_ABAP]: 'CLASS ltc_x IMPLEMENTATION.\n  METHOD run_gt.\n  ENDMETHOD.\nENDCLASS.\n',
};

const base = {
  file: ABAP,
  objectType: 'CLAS',
  objectName: 'ZCL_X',
  codeUnit: 'ZCL_X=>RUN',
  scope: 'block',
} as const;

const mapping: MutantMapping = {
  version: MAPPING_VERSION,
  mutants: [
    {
      ...base,
      id: 'aaaaaaaaaaaa',
      mutatorName: 'EqualityOperator',
      operator: 'GreaterThanBoundary',
      range: { start: { line: 3, column: 10 }, end: { line: 3, column: 11 } },
      statementRange: { start: { line: 3, column: 5 }, end: { line: 3, column: 16 } },
      original: '>',
      replacement: '>=',
      js: { file: 'output/project/zcl_x.clas.mjs', line: 10, column: 8 },
    },
    {
      ...base,
      id: 'bbbbbbbbbbbb',
      mutatorName: 'ConditionalExpression',
      operator: 'IfConditionToFalse',
      range: { start: { line: 3, column: 8 }, end: { line: 3, column: 13 } },
      statementRange: { start: { line: 3, column: 5 }, end: { line: 3, column: 16 } },
      original: 'a > b',
      replacement: 'abap_false = abap_true',
      js: { file: 'output/project/zcl_x.clas.mjs', line: 12, column: 8 },
    },
  ],
  compileErrors: [
    {
      ...base,
      id: 'cccccccccccc',
      mutatorName: 'BlockStatement',
      operator: 'MethodBodyRemoval',
      range: { start: { line: 3, column: 5 }, end: { line: 4, column: 11 } },
      statementRange: { start: { line: 3, column: 5 }, end: { line: 3, column: 16 } },
      original: 'IF a > b.\n    ENDIF.',
      replacement: '',
      reason: 'Variable "x" not found',
    },
  ],
  ignored: [],
};

const testList: TestList = {
  version: TEST_LIST_VERSION,
  classes: [
    {
      objectName: 'ZCL_X',
      localClass: 'ltc_x',
      file: 'output/project/zcl_x.clas.testclasses.mjs',
      methods: ['run_gt', 'run_other'],
      source: { file: TESTS_ABAP, methods: { run_gt: { line: 2, column: 10 } } },
    },
  ],
};

const switchLiteral = (line: number): schema.Location => ({
  start: { line, column: 9 },
  end: { line, column: 13 },
});

function strykerReport(mutants: schema.MutantResult[]): schema.MutationTestResult {
  return {
    schemaVersion: '1.0',
    thresholds: { high: 80, low: 60 },
    projectRoot: ROOT,
    files: { [JS]: { language: 'javascript', source: '// transpiled', mutants } },
    testFiles: {
      '.stryker-abap/output/project/zcl_x.clas.testclasses.mjs': {
        source: '// transpiled tests',
        tests: [
          { id: '0', name: 'ZCL_X: ltc_x->run_gt' },
          { id: '1', name: 'ZCL_X: ltc_x->run_other' },
          { id: '2', name: 'ZCL_GONE: ltc_y->old' },
        ],
      },
    },
  };
}

const killed: schema.MutantResult = {
  id: '7',
  mutatorName: 'BooleanLiteral',
  replacement: 'false',
  location: switchLiteral(10),
  status: 'Killed',
  statusReason: "Expected '1', got '0'",
  killedBy: ['0'],
  coveredBy: ['0', '1'],
  testsCompleted: 1,
  static: false,
};
const survived: schema.MutantResult = {
  id: '8',
  mutatorName: 'BooleanLiteral',
  replacement: 'false',
  location: switchLiteral(12),
  status: 'Survived',
  coveredBy: ['0'],
  testsCompleted: 2,
  static: false,
};
const noise: schema.MutantResult = {
  id: '9',
  mutatorName: 'BooleanLiteral',
  replacement: 'false',
  location: switchLiteral(99),
  status: 'Ignored',
  statusReason: 'No stryker-abap switch point',
};

const input: AbapReportInput = {
  mapping,
  testList,
  outDir: '.stryker-abap',
  projectRoot: ROOT,
  readSource: (file) => SOURCES[file] ?? '',
};

describe('toAbapReport', () => {
  const report = toAbapReport(strykerReport([noise, survived, killed]), input);

  it('maps each switch literal to its ABAP mutant, keeps Stryker results, adds compile errors', () => {
    expect(Object.keys(report.files)).toEqual([ABAP]);
    expect(report.files[ABAP]).toEqual({
      language: ABAP_LANGUAGE,
      source: SOURCES[ABAP],
      mutants: [
        {
          id: 'cccccccccccc',
          mutatorName: 'BlockStatement.MethodBodyRemoval',
          description: 'BlockStatement.MethodBodyRemoval in ZCL_X=>RUN',
          replacement: '',
          location: { start: { line: 3, column: 5 }, end: { line: 4, column: 11 } },
          status: 'CompileError',
          statusReason: 'Variable "x" not found',
        },
        {
          id: 'bbbbbbbbbbbb',
          mutatorName: 'ConditionalExpression.IfConditionToFalse',
          description: 'ConditionalExpression.IfConditionToFalse in ZCL_X=>RUN',
          replacement: 'abap_false = abap_true',
          location: { start: { line: 3, column: 8 }, end: { line: 3, column: 13 } },
          status: 'Survived',
          coveredBy: ['0'],
          testsCompleted: 2,
          static: false,
        },
        {
          id: 'aaaaaaaaaaaa',
          mutatorName: 'EqualityOperator.GreaterThanBoundary',
          description: 'EqualityOperator.GreaterThanBoundary in ZCL_X=>RUN',
          replacement: '>=',
          location: { start: { line: 3, column: 10 }, end: { line: 3, column: 11 } },
          status: 'Killed',
          statusReason: "Expected '1', got '0'",
          killedBy: ['0'],
          coveredBy: ['0', '1'],
          testsCompleted: 1,
          static: false,
        },
      ],
    });
  });

  it('takes only the BooleanLiteral result at a switch literal, not other ignored JS mutants there', () => {
    const condition: schema.MutantResult = {
      id: '6',
      mutatorName: 'ConditionalExpression',
      replacement: 'false',
      location: switchLiteral(10),
      status: 'Ignored',
      statusReason: 'Ignored because of excluded mutation "ConditionalExpression"',
    };
    const result = toAbapReport(strykerReport([condition, survived, killed]), input);
    expect(result.files[ABAP]?.mutants.find((m) => m.id === 'aaaaaaaaaaaa')?.status).toBe('Killed');
    const tested: schema.MutantResult = { ...condition, status: 'Killed' };
    expect(() => toAbapReport(strykerReport([tested, survived, killed]), input)).toThrow(
      '1 results without a switch point',
    );
  });

  it('keeps schema version, thresholds and project root', () => {
    expect(report).toMatchObject({ schemaVersion: '1.0', thresholds: { high: 80, low: 60 }, projectRoot: ROOT });
  });

  it('moves the tests to the ABAP test classes, with the method position, unknown tests to the empty file', () => {
    expect(report.testFiles).toEqual({
      '': { tests: [{ id: '2', name: 'ZCL_GONE: ltc_y->old' }] },
      [TESTS_ABAP]: {
        source: SOURCES[TESTS_ABAP],
        tests: [
          { id: '0', name: 'ZCL_X: ltc_x->run_gt', location: { start: { line: 2, column: 10 } } },
          { id: '1', name: 'ZCL_X: ltc_x->run_other' },
        ],
      },
    });
  });

  it('has the same mutation score as the Stryker report', () => {
    const stryker = calculateMutationTestMetrics(strykerReport([noise, survived, killed])).systemUnderTestMetrics;
    const abap = calculateMutationTestMetrics(report).systemUnderTestMetrics;
    expect(abap.metrics.mutationScore).toBe(stryker.metrics.mutationScore);
    expect(abap.metrics.mutationScore).toBe(50);
    expect(abap.metrics.compileErrors).toBe(1);
    expect(abap.metrics.ignored).toBe(0);
  });

  it('is valid against the mutation-testing-report-schema', () => {
    const require = createRequire(import.meta.url);
    const reportSchema = require('mutation-testing-report-schema/mutation-testing-report-schema.json') as object;
    const validate = new Ajv({ strict: false }).compile(reportSchema);
    expect(validate(report), JSON.stringify(validate.errors)).toBe(true);
  });

  it('keeps an ignored switch point, e.g. from another Ignore plugin', () => {
    const ignored: schema.MutantResult = { ...survived, status: 'Ignored', statusReason: 'other plugin' };
    const result = toAbapReport(strykerReport([killed, ignored]), input);
    expect(result.files[ABAP]?.mutants.find((m) => m.id === 'bbbbbbbbbbbb')).toMatchObject({
      status: 'Ignored',
      statusReason: 'other plugin',
    });
  });

  it('accepts an absolute output folder and a report without test files', () => {
    const withoutTests = strykerReport([killed, survived]);
    delete withoutTests.testFiles;
    const result = toAbapReport(withoutTests, { ...input, outDir: path.join(ROOT, '.stryker-abap') });
    expect(result.files[ABAP]?.mutants).toHaveLength(3);
    expect(result).not.toHaveProperty('testFiles');
  });

  it('fails when a switch point has no result', () => {
    expect(() => toAbapReport(strykerReport([killed]), input)).toThrow(
      /0 results without a switch point \(\), 1 switch points without a result \(bbbbbbbbbbbb \(output\/project\/zcl_x\.clas\.mjs:12:9\)\)/,
    );
  });

  it('fails when a result that is not ignored has no switch point', () => {
    const stray: schema.MutantResult = { ...survived, location: switchLiteral(50) };
    expect(() => toAbapReport(strykerReport([killed, survived, stray]), input)).toThrow(
      `1 results without a switch point (${JS}:50:9 (Survived))`,
    );
  });

  it('adds the mutants of Stryker disable comments as Ignored with the reason of the comment', () => {
    const withIgnored: AbapReportInput = {
      ...input,
      mapping: {
        ...mapping,
        ignored: [
          {
            ...base,
            id: 'dddddddddddd',
            mutatorName: 'EqualityOperator',
            operator: 'GreaterThanNegation',
            range: { start: { line: 3, column: 10 }, end: { line: 3, column: 11 } },
            statementRange: { start: { line: 3, column: 5 }, end: { line: 3, column: 16 } },
            original: '>',
            replacement: '<=',
            reason: 'Grenzwert fachlich irrelevant',
          },
        ],
      },
    };
    const mutants = toAbapReport(strykerReport([survived, killed]), withIgnored).files[ABAP]?.mutants ?? [];
    expect(mutants.find((m) => m.id === 'dddddddddddd')).toEqual({
      id: 'dddddddddddd',
      mutatorName: 'EqualityOperator.GreaterThanNegation',
      description: 'EqualityOperator.GreaterThanNegation in ZCL_X=>RUN',
      replacement: '<=',
      location: { start: { line: 3, column: 10 }, end: { line: 3, column: 11 } },
      status: 'Ignored',
      statusReason: 'Grenzwert fachlich irrelevant',
    });
  });

  it('names a mutant by group and operator and describes it with its code unit', () => {
    expect(mutatorNameOf({ mutatorName: 'A', operator: 'B' })).toBe('A.B');
    expect(descriptionOf({ mutatorName: 'A', operator: 'B', codeUnit: 'FORM C' })).toBe('A.B in FORM C');
  });
});
