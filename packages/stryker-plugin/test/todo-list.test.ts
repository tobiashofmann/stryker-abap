// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Script } from 'node:vm';
import type { schema } from '@stryker-mutator/api/core';
import { describe, expect, it } from 'vitest';
import type { MappedMutant } from '@abap/stryker-engine';
import { todoList, todoListHtml } from '@abap/stryker-plugin';

type Range = MappedMutant['range'];
const span = (line: number, from: number, to: number, end = line): Range => ({
  start: { line, column: from },
  end: { line: end, column: to },
});

const SOURCE = `METHOD run.
  IF a > 0
     AND b = 1.
    c = '<b>'.
  ENDIF. d = 2.
ENDMETHOD.
METHOD other.
  e = 1.
ENDMETHOD.`;

const mapped = new Map<string, MappedMutant>();
function mutant(
  id: string,
  status: schema.MutantStatus,
  mutatorName: string,
  location: Range,
  replacement: string,
  statementRange: Range,
  extra: Partial<schema.MutantResult> & { codeUnit?: string } = {},
): schema.MutantResult {
  const { codeUnit = 'ZCL_X=>RUN', ...result } = extra;
  mapped.set(id, { id, codeUnit, statementRange } as MappedMutant);
  return { id, status, mutatorName, location, replacement, ...result };
}

const IF = span(2, 3, 16, 3);
const files: schema.FileResultDictionary = {
  'src/zcl_fine.clas.abap': {
    language: 'abap',
    source: 'x = 1.',
    mutants: [mutant('f', 'Killed', 'A.B', span(1, 1, 2), '', span(1, 1, 7))],
  },
  'src/zcl_x.clas.abap': {
    language: 'abap',
    source: SOURCE,
    mutants: [
      mutant('1', 'Survived', 'EqualityOperator.GreaterThanBoundary', span(2, 8, 9), '>=', IF, { coveredBy: ['t1'] }),
      mutant('2', 'Survived', 'AbapNumericLiteral.OneToZero', span(3, 14, 15), '0', IF, { coveredBy: ['t1', 't2'] }),
      mutant('3', 'Survived', 'BlockStatement.IfBodyRemoval', span(4, 5, 15), '', IF),
      mutant('4', 'Killed', 'ConditionalExpression.IfConditionToTrue', span(2, 6, 15, 3), 'x', IF),
      mutant('5', 'NoCoverage', 'StringLiteral.FilledStringToEmpty', span(4, 9, 14), "''", span(4, 5, 15)),
      mutant('6', 'Survived', 'AbapAssignment.AssignmentRemoval', span(5, 10, 16), '', span(5, 10, 16)),
      mutant('7', 'NoCoverage', 'BlockStatement.MethodBodyRemoval', span(8, 3, 9), '', span(7, 1, 14), {
        codeUnit: 'ZCL_X=>OTHER',
      }),
      mutant('8', 'CompileError', 'A.B', span(8, 3, 4), 'x', span(8, 3, 9), { codeUnit: 'ZCL_X=>OTHER' }),
    ],
  },
  'src/zcl_x.clas.locals_imp.abap': {
    language: 'abap',
    source: 'y = 1.',
    mutants: [mutant('9', 'Ignored', 'A.B', span(1, 5, 6), '0', span(1, 1, 7), { statusReason: 'no <effect>' })],
  },
};
const report: schema.MutationTestResult = {
  schemaVersion: '1.0',
  thresholds: { high: 80, low: 60 },
  files,
  testFiles: {
    'src/zcl_x.clas.testclasses.abap': {
      tests: [
        { id: 't1', name: 'ZCL_X: ltcl->first' },
        { id: 't2', name: 'ZCL_Y: ltcl->second' },
      ],
    },
  },
};

describe('todoList', () => {
  const list = todoList(report, mapped);

  it('puts the objects with something to do first, all files of an object together', () => {
    expect(list.objects.map((o) => [o.name, o.items.length, o.detected, o.valid])).toEqual([
      ['ZCL_X', 4, 1, 7],
      ['ZCL_FINE', 0, 1, 1],
    ]);
    expect(list.errors).toBe(1);
  });

  it('makes one entry per statement, also of a mutant in the block below it', () => {
    const [first] = list.objects[0]!.items;
    expect(first).toMatchObject({ kind: 'weakTest', codeUnit: 'ZCL_X=>RUN', lines: [2, 3] });
    expect(first!.source).toEqual(['  IF a > 0', '     AND b = 1.']);
    expect(first!.changes.map((c) => c.change)).toEqual([
      { from: '>', to: '>=' },
      { from: '1', to: '0' },
      'the code inside IF is removed',
    ]);
    expect(first!.tests).toEqual(['ZCL_X: ltcl->first', 'ZCL_Y: ltcl->second']);
    expect(first!.nextSteps[0]).toMatch(/boundary/);
    expect(first!.comment).toBe(
      '" Stryker disable next-line EqualityOperator.GreaterThanBoundary,AbapNumericLiteral.OneToZero,BlockStatement.IfBodyRemoval: ',
    );
  });

  it('suggests no comment for a statement behind another one on the same line', () => {
    const second = list.objects[0]!.items.find((i) => i.lines[0] === 5)!;
    expect(second.changes[0]!.change).toEqual({ from: 'd = 2.', to: '' });
    expect(second.comment).toBeUndefined();
  });

  it('makes one entry per method for code no test runs', () => {
    const untested = list.objects[0]!.items.filter((i) => i.kind === 'noTest');
    expect(untested.map((i) => [i.codeUnit, i.wholeUnit, i.lines])).toEqual([
      ['ZCL_X=>RUN', false, [4]],
      ['ZCL_X=>OTHER', true, [7]],
    ]);
  });

  it('lists accepted places with their reason', () => {
    expect(list.accepted).toEqual([
      { file: 'src/zcl_x.clas.locals_imp.abap', codeUnit: 'ZCL_X=>RUN', line: 1, reason: 'no <effect>', mutants: 1 },
    ]);
  });

  it('works without mapping.json: every mutated position is a place', () => {
    const items = todoList(report).objects[0]!.items;
    expect(items.map((i) => i.lines[0])).toEqual([2, 3, 4, 4, 5]);
  });
});

describe('todoListHtml', () => {
  const html = todoListHtml(report, mapped);

  it('starts with what is to do and folds away the rest', () => {
    expect(html).toContain('<h1>4 places to check</h1>');
    expect(html).toContain('2 places without a test');
    expect(html).toContain('2 places where tests check too little');
    expect(html).toContain('1 of 2 objects without open points');
    expect(html).toContain('<details class="object no-test" open>');
    expect(html).toContain('<details class="folded fine"><summary>In order: <span class="count">1</span> object,');
    expect(html).toContain('ZCL_X=&gt;RUN, lines 2–3</a>');
    expect(html).toContain('<code>ltcl-&gt;first</code>, <code>ZCL_Y: ltcl-&gt;second</code>');
  });

  it('links to the file in the report, whose paths leave out the common folders', () => {
    expect(html).toContain('href="#mutant/zcl_x.clas.abap"');
  });

  it('names file and test files of each place, so the page can limit the list to what the report shows', () => {
    expect(html).toContain('<article class="no-test" data-file="zcl_x.clas.abap" data-tests="[]">');
    // Both tests are in this file
    expect(html).toContain(
      '<article class="weak-test" data-file="zcl_x.clas.abap" data-tests="[&quot;zcl_x.clas.testclasses.abap&quot;]">',
    );
    expect(html).toContain('{"file":"zcl_x.clas.abap","detected":1,"valid":7}');
  });

  it('escapes code and reasons, and its script parses', () => {
    expect(html).toContain('no &lt;effect&gt;');
    expect(html).not.toContain('<effect>');
    const script = html.slice(html.indexOf('<script>') + '<script>'.length, html.lastIndexOf('</script>'));
    expect(script).toContain('TODO_COUNTS');
    expect(() => new Script(script)).not.toThrow();
  });

  it('folds all objects when there are many places', () => {
    const { mutants, source } = files['src/zcl_x.clas.abap']!;
    const many = Object.fromEntries(
      ['a', 'b', 'c'].map((n) => [`src/zcl_${n}.clas.abap`, { language: 'abap', source, mutants }]),
    );
    expect(todoListHtml({ ...report, files: many }, mapped).match(/<details class="object[^>]*>/g)).toEqual([
      '<details class="object no-test">',
      '<details class="object no-test">',
      '<details class="object no-test">',
    ]);
  });

  it('says so when there is nothing to do or no result', () => {
    const only = (file: string) => ({ ...report, files: { [file]: files[file]! } });
    expect(todoListHtml(only('src/zcl_fine.clas.abap'), mapped)).toContain('<h1>Nothing to do');
    expect(todoListHtml(only('src/zcl_x.clas.locals_imp.abap'), mapped)).toContain('<h1>No results');
    expect(todoListHtml({ ...report, files: {} }, mapped)).toBe('');
  });
});
