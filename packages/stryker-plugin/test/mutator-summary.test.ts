// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Script } from 'node:vm';
import type { schema } from '@stryker-mutator/api/core';
import { describe, expect, it } from 'vitest';
import { calculateMetrics, normalizeFileNames } from 'mutation-testing-metrics';
import {
  commonFolders,
  filterReport,
  mutantsInView,
  mutatorSummary,
  mutatorSummaryHtml,
  mutatorTable,
  summarize,
  summaryData,
  viewOf,
} from '@abap/stryker-plugin';

const at = (line: number): schema.Location => ({ start: { line, column: 1 }, end: { line, column: 2 } });

let next = 0;
const mutant = (mutatorName: string, status: schema.MutantStatus): schema.MutantResult => ({
  id: String(next++),
  mutatorName,
  status,
  location: at(next),
});

/** An ABAP report over two files: the counts of a mutator add up across files. */
const REPORT: schema.MutationTestResult = {
  schemaVersion: '1.0',
  thresholds: { high: 80, low: 60 },
  files: {
    'src/zcl_a.clas.abap': {
      language: 'abap',
      source: '',
      mutants: [
        mutant('EqualityOperator.GreaterThanBoundary', 'Killed'),
        mutant('EqualityOperator.GreaterThanBoundary', 'Survived'),
        mutant('EqualityOperator.LessThanNegation', 'Killed'),
        mutant('BlockStatement.MethodBodyRemoval', 'Killed'),
        mutant('BlockStatement.MethodBodyRemoval', 'NoCoverage'),
        mutant('BlockStatement.IfBodyRemoval', 'CompileError'),
      ],
    },
    'src/zcl_b.clas.abap': {
      language: 'abap',
      source: '',
      mutants: [
        mutant('EqualityOperator.GreaterThanBoundary', 'Timeout'),
        mutant('BlockStatement.MethodBodyRemoval', 'Ignored'),
        mutant('Custom.<Rule> & "x"', 'Survived'),
      ],
    },
  },
};

describe('mutator summary', () => {
  it('counts per operator and per group over all files, sorted by name, score as Stryker computes it', () => {
    const summary = mutatorSummary(REPORT);
    expect(summary.map((g) => [g.group.name, g.operators.map((o) => o.name)])).toEqual([
      ['BlockStatement', ['BlockStatement.IfBodyRemoval', 'BlockStatement.MethodBodyRemoval']],
      ['Custom', ['Custom.<Rule> & "x"']],
      ['EqualityOperator', ['EqualityOperator.GreaterThanBoundary', 'EqualityOperator.LessThanNegation']],
    ]);
    const [block, , equality] = summary;
    expect(block!.group).toMatchObject({ killed: 1, noCoverage: 1, compileErrors: 1, ignored: 1, total: 4 });
    // Errors and ignored mutants are not valid: 1 detected of 2 valid
    expect(block!.group.mutationScore).toBe(50);
    expect(block!.operators[0]!.mutationScore).toBeNaN();
    // Killed and timeout count as detected: 2 of 3
    expect(equality!.operators[0]).toMatchObject({ killed: 1, timeout: 1, survived: 1, total: 3 });
    expect(equality!.operators[0]!.mutationScore).toBeCloseTo(66.67, 2);
    expect(equality!.group).toMatchObject({ killed: 2, timeout: 1, survived: 1, total: 4, mutationScore: 75 });
  });

  it('takes a mutator name without a dot as its own group', () => {
    const report = { ...REPORT, files: { f: { language: 'abap', source: '', mutants: [mutant('Plain', 'Killed')] } } };
    const [plain] = mutatorSummary(report);
    expect(plain!.group).toMatchObject({ name: 'Plain', total: 1 });
    expect(plain!.operators.map((o) => o.name)).toEqual(['Plain']);
    expect(mutatorTable(report)).toContain('\n  Plain ');
  });

  it('mutatorTable prints a row per group and its operators below, indented', () => {
    expect(mutatorTable(REPORT)).toBe(
      [
        '----------------------|---------|----------|-----------|------------|----------|----------|----------',
        'Mutator               | % score | # killed | # timeout | # survived | # no cov | # errors | # ignored',
        '----------------------|---------|----------|-----------|------------|----------|----------|----------',
        'BlockStatement        |   50.00 |        1 |         0 |          0 |        1 |        1 |         1',
        '  IfBodyRemoval       |     n/a |        0 |         0 |          0 |        0 |        1 |         0',
        '  MethodBodyRemoval   |   50.00 |        1 |         0 |          0 |        1 |        0 |         1',
        'Custom                |    0.00 |        0 |         0 |          1 |        0 |        0 |         0',
        '  <Rule> & "x"        |    0.00 |        0 |         0 |          1 |        0 |        0 |         0',
        'EqualityOperator      |   75.00 |        2 |         1 |          1 |        0 |        0 |         0',
        '  GreaterThanBoundary |   66.67 |        1 |         1 |          1 |        0 |        0 |         0',
        '  LessThanNegation    |  100.00 |        1 |         0 |          0 |        0 |        0 |         0',
        '----------------------|---------|----------|-----------|------------|----------|----------|----------',
      ].join('\n'),
    );
  });

  it('is empty without mutants', () => {
    const empty = { ...REPORT, files: {} };
    expect(mutatorSummary(empty)).toEqual([]);
    expect(mutatorTable(empty)).toBe('');
    expect(mutatorSummaryHtml(empty)).toBe('');
  });

  it('scores exactly as mutation-testing-metrics (Stryker) for every mix of statuses', () => {
    const statuses: schema.MutantStatus[] = [
      'Killed',
      'Survived',
      'NoCoverage',
      'Timeout',
      'CompileError',
      'RuntimeError',
      'Ignored',
      'Pending',
    ];
    for (let mask = 1; mask < 1 << statuses.length; mask += 7) {
      const mutants = statuses.filter((_, i) => (mask & (1 << i)) !== 0).map((st) => mutant('G.Op', st));
      const expected = calculateMetrics({ f: { language: 'abap', source: '', mutants } }).metrics;
      const [group] = summarize(mutants);
      expect(group!.group.mutationScore).toEqual(expected.mutationScore);
      expect(group!.group.total).toBe(expected.totalMutants);
    }
  });
});

/** Two folders and two test files, as abapGit packages: names as mutation-testing-elements shows them. */
const NESTED: schema.MutationTestResult = {
  schemaVersion: '1.0',
  thresholds: { high: 80, low: 60 },
  files: {
    'src/sales/zcl_order.clas.abap': {
      language: 'abap',
      source: '',
      mutants: [
        { ...mutant('EqualityOperator.GreaterThanBoundary', 'Survived'), coveredBy: ['t1'] },
        { ...mutant('BlockStatement.MethodBodyRemoval', 'Killed'), coveredBy: ['t1'], killedBy: ['t1'] },
      ],
    },
    'src/stock/zcl_stock.clas.abap': {
      language: 'abap',
      source: '',
      mutants: [
        { ...mutant('EqualityOperator.LessThanBoundary', 'Killed'), killedBy: ['t2'] },
        mutant('BlockStatement.MethodBodyRemoval', 'NoCoverage'),
      ],
    },
  },
  testFiles: {
    'src/sales/zcl_order.clas.testclasses.abap': { tests: [{ id: 't1', name: 'ZCL_ORDER: ltc->a' }] },
    'src/stock/zcl_stock.clas.testclasses.abap': { tests: [{ id: 't2', name: 'ZCL_STOCK: ltc->b' }] },
  },
};

describe('mutator summary in the HTML report', () => {
  it('names files as mutation-testing-elements does: without the folders all files share', () => {
    const data = summaryData(NESTED);
    expect([...new Set(data.mutants.map((m) => m.file))]).toEqual([
      'sales/zcl_order.clas.abap',
      'stock/zcl_stock.clas.abap',
    ]);
    expect(data.testFiles).toEqual({
      'sales/zcl_order.clas.testclasses.abap': ['t1'],
      'stock/zcl_stock.clas.testclasses.abap': ['t2'],
    });
    expect(data.mutants[1]).toMatchObject({ column: 1, tests: ['t1'] });
    expect(data.thresholds).toEqual({ high: 80, low: 60 });
  });

  it('viewOf reads the URL hash of mutation-testing-elements', () => {
    expect(viewOf('')).toEqual({ view: 'mutant', path: [] });
    expect(viewOf('#mutant')).toEqual({ view: 'mutant', path: [] });
    expect(viewOf('#mutant/sales/zcl_order.clas.abap')).toEqual({
      view: 'mutant',
      path: ['sales', 'zcl_order.clas.abap'],
    });
    expect(viewOf('#test/a%20b/')).toEqual({ view: 'test', path: ['a b'] });
  });

  it('mutantsInView: all at the root, a folder or file in the mutant view, covered mutants in the test view', () => {
    const data = summaryData(NESTED);
    const files = (view: string, path: string[]) => mutantsInView(data, view, path).map((m) => `${m.file} ${m.status}`);
    expect(files('mutant', [])).toHaveLength(4);
    expect(files('test', [])).toHaveLength(4);
    expect(files('mutant', ['stock'])).toEqual([
      'stock/zcl_stock.clas.abap Killed',
      'stock/zcl_stock.clas.abap NoCoverage',
    ]);
    expect(files('mutant', ['sales', 'zcl_order.clas.abap'])).toHaveLength(2);
    // A folder name that is only the start of another name does not match
    expect(files('mutant', ['sale'])).toEqual([]);
    expect(files('test', ['stock', 'zcl_stock.clas.testclasses.abap'])).toEqual(['stock/zcl_stock.clas.abap Killed']);
    expect(files('test', ['sales'])).toEqual([
      'sales/zcl_order.clas.abap Survived',
      'sales/zcl_order.clas.abap Killed',
    ]);
  });

  it('filterReport keeps the mutants of a group or operator and status, and only files that have some', () => {
    const ids = (r: schema.MutationTestResult) =>
      Object.entries(r.files).map(
        ([f, v]) => `${f}: ${v.mutants.map((m) => m.mutatorName + ' ' + m.status).join(', ')}`,
      );
    expect(ids(filterReport(NESTED, 'EqualityOperator', ['Survived']))).toEqual([
      'src/sales/zcl_order.clas.abap: EqualityOperator.GreaterThanBoundary Survived',
    ]);
    expect(ids(filterReport(NESTED, 'BlockStatement.MethodBodyRemoval'))).toEqual([
      'src/sales/zcl_order.clas.abap: BlockStatement.MethodBodyRemoval Killed',
      'src/stock/zcl_stock.clas.abap: BlockStatement.MethodBodyRemoval NoCoverage',
    ]);
    // A group name is not the start of another group's name
    expect(ids(filterReport(NESTED, 'Block'))).toEqual([]);
    expect(filterReport(NESTED, 'EqualityOperator').thresholds).toBe(NESTED.thresholds);
  });

  it('filterReport keeps only the tests that cover or kill a kept mutant, and test files that have some', () => {
    const tests = (r: schema.MutationTestResult) =>
      Object.entries(r.testFiles ?? {}).map(([f, v]) => `${f}: ${v.tests.map((t) => t.id).join(',')}`);
    // t1 covers the survivor in sales
    expect(tests(filterReport(NESTED, 'EqualityOperator', ['Survived']))).toEqual([
      'src/sales/zcl_order.clas.testclasses.abap: t1',
    ]);
    // t2 only kills (killedBy, no coveredBy)
    expect(tests(filterReport(NESTED, 'EqualityOperator.LessThanBoundary'))).toEqual([
      'src/stock/zcl_stock.clas.testclasses.abap: t2',
    ]);
    // No test covers a NoCoverage mutant
    expect(tests(filterReport(NESTED, 'BlockStatement', ['NoCoverage']))).toEqual([]);
  });

  it('filterReport leaves the test files as they are without coverage data', () => {
    const files = Object.fromEntries(
      Object.entries(NESTED.files).map(([f, v]) => [
        f,
        { ...v, mutants: v.mutants.map((m) => ({ ...m, coveredBy: undefined, killedBy: undefined })) },
      ]),
    );
    const noCoverage = { ...NESTED, files };
    expect(filterReport(noCoverage, 'BlockStatement', ['NoCoverage']).testFiles).toBe(NESTED.testFiles);
  });

  it('commonFolders finds the folders mutation-testing-elements leaves out of its paths', () => {
    const cases = [
      ['src/sales/a.abap', 'src/stock/b.abap'],
      ['src/sales/a.abap', 'src/sales/b.abap'],
      ['src/sales/a.abap'],
      ['a.abap', 'src/b.abap'],
      ['src/sales/x/a.abap', 'src/sales/b.abap'],
    ];
    for (const names of cases) {
      const folders = commonFolders(names);
      const normalized = Object.keys(normalizeFileNames(Object.fromEntries(names.map((n) => [n, 0]))));
      expect(names.map((n) => n.split('/').slice(folders.length).join('/'))).toEqual(normalized);
    }
    expect(commonFolders(['src/sales/a.abap', 'src/stock/b.abap'])).toEqual(['src']);
    expect(commonFolders(['src/sales/a.abap'])).toEqual(['src', 'sales']);
    expect(commonFolders([])).toEqual([]);
  });

  it('mutatorSummaryHtml embeds the data, the counting functions and a script that parses', () => {
    const html = mutatorSummaryHtml(NESTED);
    expect(html).toMatch(/^<details id="mutator-summary">/);
    expect(html).toContain('<th scope="col" data-col="survived" title="All covering tests passed">Survived</th>');
    expect(html).toContain('function viewOf(');
    expect(html).toContain('function mutantsInView(');
    expect(html).toContain('function summarize(');
    expect(html).toContain('function filterReport(');
    expect(html).toContain('function commonFolders(');
    // Under a filter the file view ticks every status (mte-file of mutation-testing-elements 3.8.4)
    expect(html).toContain("el.localName === 'mte-file'");
    expect(html).toContain('view.selectedMutantStates = ALL_STATES');
    expect(html).toContain('"file":"sales/zcl_order.clas.abap"');
    const script = html.slice(html.indexOf('<script>') + '<script>'.length, html.lastIndexOf('</script>'));
    expect(script).toContain('function viewOf(');
    // Compiled, not run: no syntax errors in the page script
    expect(() => new Script(script)).not.toThrow();
  });

  it('mutatorSummaryHtml escapes < in the data, so a mutator name cannot end the script', () => {
    const html = mutatorSummaryHtml(REPORT);
    expect(html).toContain('Custom.\\u003cRule> & \\"x\\"');
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });
});
