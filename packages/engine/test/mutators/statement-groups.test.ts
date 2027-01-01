// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  AbapProject,
  MutatorFilter,
  MutatorRegistry,
  builtinMutators,
  findMutations,
  generateSchemata,
} from '@abap/stryker-engine';
import { describeMutation } from './fixture.js';

/** Table 3 of mutator_mapping.md: removed statements, conditions of Open SQL, chained statements. */

const SWITCH_CLASS_FILE = {
  path: 'zcl_stryker_abap.clas.abap',
  content: readFileSync(
    fileURLToPath(new URL('../../../abap-lib/abap/zcl_stryker_abap.clas.abap', import.meta.url)),
    'utf8',
  ),
};

function project(body: string): AbapProject {
  const content = `CLASS zcl_t DEFINITION PUBLIC.
  PUBLIC SECTION.
    EVENTS changed.
    METHODS constructor.
    METHODS m IMPORTING iv_a TYPE i OPTIONAL iv_s TYPE string OPTIONAL EXPORTING ev TYPE i.
ENDCLASS.
CLASS zcl_t IMPLEMENTATION.
  METHOD constructor.
    super->constructor( ).
  ENDMETHOD.
  METHOD m.
    DATA: a TYPE i, b TYPE i, c TYPE i, s TYPE string, x TYPE x, y TYPE x, t TYPE STANDARD TABLE OF i.
    DATA: BEGIN OF ls, a TYPE i, b TYPE i, END OF ls, ls2 LIKE ls, lt LIKE STANDARD TABLE OF ls, lo TYPE REF TO object.
${body}
  ENDMETHOD.
ENDCLASS.
`;
  const p = AbapProject.fromFiles([{ path: 'zcl_t.clas.abap', content }, SWITCH_CLASS_FILE]);
  const parserErrors = p.parserIssues().filter((i) => i.getKey() === 'parser_error');
  expect(parserErrors.map((i) => i.getMessage())).toEqual([]);
  return p;
}

const find = (p: AbapProject, groups: readonly string[]) =>
  findMutations(p, {
    registry: new MutatorRegistry(builtinMutators.filter((m) => groups.includes(m.name))),
    filter: MutatorFilter.everything(),
  });

const mutate = (body: string, ...groups: string[]) => find(project(body), groups).map(describeMutation);

/** The mutant branches of the snippet, sorted; every mutant must be valid ABAP. */
function branches(body: string, ...groups: string[]): string[] {
  const p = project(body);
  expect(p.parserIssues().map((i) => i.getMessage())).toEqual([]);
  const result = generateSchemata(p, find(p, groups));
  expect(result.compileErrors.map((e) => e.reason)).toEqual([]);
  const text = result.files.find((f) => f.path === 'zcl_t.clas.abap')!.content;
  return [...text.matchAll(/ELSE\.\n([\s\S]*?)\s*ENDIF\./g)].map((m) => m[1]!.trim()).sort();
}

describe('AbapCall', () => {
  it.each([
    ['me->m( ).', 'MethodCallRemoval'],
    ['CALL METHOD me->m.', 'MethodCallRemoval'],
    ["CALL FUNCTION 'Z_F' EXPORTING a = b.", 'FunctionCallRemoval'],
    ['PERFORM f USING a.', 'PerformRemoval'],
    ['RAISE EVENT changed.', 'RaiseEventRemoval'],
  ])('removes %s', (statement, operator) => {
    expect(mutate(`    ${statement}`, 'AbapCall')).toEqual([`${operator}: ${statement} -> `]);
  });

  it('keeps super->constructor( ) and calls whose result is used', () => {
    expect(mutate('    a = strlen( s ).', 'AbapCall')).toEqual([]);
  });

  it('removes a call that declares a variable, which keeps its initial value', () => {
    expect(branches('    m( IMPORTING ev = DATA(new) ).\n    a = new.', 'AbapCall')).toEqual(['']);
  });
});

describe('AbapClear and AbapAssignment', () => {
  it('removes CLEAR, REFRESH, FREE and MOVE-CORRESPONDING', () => {
    expect(
      mutate(
        '    CLEAR a.\n    REFRESH t.\n    FREE t.\n    MOVE-CORRESPONDING ls TO ls2.',
        'AbapClear',
        'AbapAssignment',
      ),
    ).toEqual([
      'ClearRemoval: CLEAR a. -> ',
      'RefreshRemoval: REFRESH t. -> ',
      'FreeRemoval: FREE t. -> ',
      'MoveCorrespondingRemoval: MOVE-CORRESPONDING ls TO ls2. -> ',
    ]);
  });

  it('removes only assignments of a plain variable or field', () => {
    const body = `    a = b.
    MOVE a TO b.
    ls-a = ls2-b.
    a = 1.
    a = b + 1.
    a = strlen( s ).
    DATA(new) = b.
    a = b = c.
    a += b.
    s = abap_true.
    lo ?= me.`;
    expect(mutate(body, 'AbapAssignment')).toEqual([
      'AssignmentRemoval: a = b. -> ',
      'AssignmentRemoval: MOVE a TO b. -> ',
      'AssignmentRemoval: ls-a = ls2-b. -> ',
    ]);
  });

  it('removes assignments and MOVE-CORRESPONDING by default', () => {
    const found = findMutations(project('    a = b.\n    MOVE-CORRESPONDING ls TO ls2.'));
    expect(found.map((m) => m.operator)).toEqual([
      'MethodBodyRemoval',
      'AssignmentRemoval',
      'MethodBodyRemoval',
      'MoveCorrespondingRemoval',
    ]);
  });
});

describe('Open SQL', () => {
  it('removes writing statements', () => {
    const body = `    INSERT ztab FROM ls.
    INSERT ztab FROM TABLE lt.
    UPDATE ztab SET a = 1 WHERE b = 2.
    MODIFY ztab FROM TABLE lt.
    DELETE FROM ztab WHERE a = 1.`;
    expect(mutate(body, 'AbapSqlWrite').map((m) => m.split(':')[0])).toEqual([
      'InsertRemoval',
      'InsertRemoval',
      'UpdateRemoval',
      'ModifyRemoval',
      'DeleteRemoval',
    ]);
  });

  it('changes the conditions of UPDATE and DELETE, but not the assigned values', () => {
    expect(mutate('    UPDATE ztab SET a = 1 WHERE b = 2 AND c = 3.', 'AbapSqlWhere')).toEqual([
      'ConditionRemoval: b = 2 AND -> ',
      'EqualityNegation: = -> <>',
      'AndToOr: AND -> OR',
      'ConditionRemoval: AND c = 3 -> ',
      'EqualityNegation: = -> <>',
    ]);
    expect(mutate('    DELETE FROM ztab WHERE b < 2.', 'AbapSqlWhere')).toHaveLength(2);
  });

  it('negates BETWEEN, IN, LIKE and IS NULL in both directions', () => {
    const where = (cond: string) => mutate(`    SELECT a FROM ztab WHERE ${cond} INTO TABLE @t.`, 'AbapSqlWhere');
    expect(where('a BETWEEN 1 AND 2')).toEqual(['BetweenNegation: BETWEEN -> NOT BETWEEN']);
    expect(where('a NOT BETWEEN 1 AND 2')).toEqual(['NotBetweenNegation: NOT BETWEEN -> BETWEEN']);
    expect(where('a IN @t')).toEqual(['InNegation: IN -> NOT IN']);
    expect(where('a NOT IN ( 1, 2 )')).toEqual(['NotInNegation: NOT IN -> IN']);
    expect(where("a like 'A%'")).toEqual(['LikeNegation: like -> not like']);
    expect(where("a NOT LIKE 'A%'")).toEqual(['NotLikeNegation: NOT LIKE -> LIKE']);
    expect(where('a IS NULL')).toEqual(['IsNullNegation: NULL -> NOT NULL']);
    expect(where('a IS NOT NULL')).toEqual(['NotIsNullNegation: NOT NULL -> NULL']);
  });

  it('changes HAVING and the ON of joins', () => {
    const body = `    SELECT x~a, COUNT(*) FROM ztab AS x INNER JOIN zt2 AS y ON x~a = y~a
      GROUP BY x~a HAVING COUNT(*) > 1 INTO TABLE @lt.`;
    expect(mutate(body, 'AbapSqlWhere')).toEqual([
      'EqualityNegation: = -> <>',
      'GreaterThanBoundary: > -> >=',
      'GreaterThanNegation: > -> <=',
    ]);
  });

  it('reverses ORDER BY without a direction, but not PRIMARY KEY', () => {
    const order = (by: string) => mutate(`    SELECT a FROM ztab ORDER BY ${by} INTO TABLE @t.`, 'AbapSqlResult');
    expect(order('a, b DESCENDING, c')).toEqual([
      'DefaultToDescending: a -> a DESCENDING',
      'DescendingToAscending: DESCENDING -> ASCENDING',
      'DefaultToDescending: c -> c DESCENDING',
    ]);
    expect(order('PRIMARY KEY')).toEqual([]);
  });
});

describe('additions to other groups', () => {
  it('reverses SORT without a direction', () => {
    const sort = (statement: string) => mutate(`    ${statement}`, 'AbapItabSort');
    expect(sort('SORT t.')).toEqual(['DefaultToDescending: t -> t DESCENDING']);
    expect(sort('sort lt by a.')).toEqual(['DefaultToDescending: a -> a descending']);
    expect(sort('SORT lt BY a b DESCENDING.')).toEqual([
      'DefaultToDescending: a -> a DESCENDING',
      'DescendingToAscending: DESCENDING -> ASCENDING',
    ]);
    // The direction before BY applies to all components
    expect(sort('SORT lt DESCENDING BY a.')).toEqual(['DescendingToAscending: DESCENDING -> ASCENDING']);
    expect(sort('SORT lt BY (s).')).toEqual([]);
  });

  it.each([
    ['CONDENSE s.', 'AbapStringFunction', ['CondenseStatementRemoval: CONDENSE s. -> ']],
    [
      'CONDENSE s NO-GAPS.',
      'AbapStringFunction',
      ['CondenseStatementRemoval: CONDENSE s NO-GAPS. -> ', 'NoGapsRemoval: NO-GAPS -> '],
    ],
    ['a = abs( b - c ).', 'AbapRounding', ['AbsRemoval: abs( b - c ) -> ( b - c )']],
    ['x = x BIT-AND y.', 'AbapIntegerArithmetic', ['BitAndToBitOr: BIT-AND -> BIT-OR']],
    ['x = x bit-or y.', 'AbapIntegerArithmetic', ['BitOrToBitAnd: bit-or -> bit-and']],
    ['x = x BIT-XOR y.', 'AbapIntegerArithmetic', ['BitXorToBitAnd: BIT-XOR -> BIT-AND']],
    ['ls = CORRESPONDING #( ls2 EXCEPT a b ).', 'AbapConstructor', ['ExceptRemoval: EXCEPT a b -> ']],
    [
      'IF lo IS INSTANCE OF zcl_t. ENDIF.',
      'AbapReferenceCheck',
      ['IsInstanceOfNegation: IS INSTANCE -> IS NOT INSTANCE'],
    ],
    [
      'IF lo IS NOT INSTANCE OF zcl_t. ENDIF.',
      'AbapReferenceCheck',
      ['IsNotInstanceOfNegation: IS NOT INSTANCE -> IS INSTANCE'],
    ],
  ])('%s', (statement, group, expected) => {
    expect(mutate(`    ${statement}`, group)).toEqual(expected);
    expect(branches(`    ${statement}`, group)).not.toEqual([]);
  });

  it.each([
    ['s = condense( substring( val = s off = 1 ) ).', 'AbapStringFunction', 'CondenseRemoval: %s -> %a'],
    ['s = condense( val = substring( val = s off = 1 ) ).', 'AbapStringFunction', 'CondenseRemoval: %s -> %a'],
    ['s = reverse( substring( val = s off = 1 ) ).', 'MethodExpression', 'ReverseRemoval: %s -> %a'],
    ['a = abs( round( val = b dec = 1 ) ).', 'AbapRounding', 'AbsRemoval: %s -> ( %a )'],
    ['a = round( dec = nmax( val = 1 val2 = 2 ) val = b ).', 'AbapRounding', 'RoundToTrunc: %s -> trunc( b )'],
  ])('takes the argument of the call itself, not of a nested one: %s', (statement, group, expected) => {
    const call = statement.replace(/^\w+ = (.*)\.$/, '$1');
    const argument = call.replace(/^\w+\( (?:val = )?(.*) \)$/, '$1');
    expect(mutate(`    ${statement}`, group)).toContain(expected.replace('%s', call).replace('%a', argument));
  });

  it('removes COLLECT', () => {
    expect(mutate('    COLLECT ls INTO lt.', 'AbapItabModify')).toContain('CollectRemoval: COLLECT ls INTO lt. -> ');
  });

  it('removes MODIFY ENTITIES and COMMIT ENTITIES', () => {
    const body = `    MODIFY ENTITIES OF zi_x ENTITY x CREATE FIELDS ( a ) WITH lt FAILED DATA(failed).
    COMMIT ENTITIES.`;
    expect(mutate(body, 'AbapSideEffect').map((m) => m.split(':')[0])).toEqual([
      'ModifyEntitiesRemoval',
      'CommitEntitiesRemoval',
    ]);
  });

  it("does not take the ID of SET PARAMETER ID 'X' for a boolean value", () => {
    expect(mutate("    SET PARAMETER ID 'X' FIELD 'X'.", 'BooleanLiteral')).toEqual(["CharTrueNegation: 'X' -> ' '"]);
    expect(mutate("    MESSAGE 'Stop' TYPE 'X'.", 'BooleanLiteral')).toEqual([]);
  });
});

describe('chained statements', () => {
  it('removes one part and keeps the others', () => {
    expect(branches('    CLEAR: a, b, c.', 'AbapClear')).toEqual(
      ['CLEAR:  b, c.', 'CLEAR: a,  c.', 'CLEAR: a, b.'].sort(),
    );
  });

  it('removes a chain with a single part completely', () => {
    expect(branches('    CLEAR: a.', 'AbapClear')).toEqual(['']);
  });

  it('copes with comments and line breaks between the parts', () => {
    expect(branches('    CLEAR: a, " first\n           b. " second', 'AbapClear')).toEqual([
      'CLEAR:  " first\n           b.',
      'CLEAR: a.',
    ]);
  });

  it('changes a value inside one part, but nothing before the colon', () => {
    expect(branches('    MOVE: 1 TO a, 2 TO b.', 'AbapNumericLiteral')).toEqual([
      'MOVE: 0 TO a, 2 TO b.',
      'MOVE: 1 TO a, 1 TO b.',
      'MOVE: 1 TO a, 3 TO b.',
      'MOVE: 2 TO a, 2 TO b.',
    ]);
    expect(mutate('    MOVE 1 TO: a, b.', 'AbapNumericLiteral')).toEqual([]);
    expect(mutate('    MOVE a TO: b, c.', 'AbapAssignment')).toHaveLength(2);
  });

  it('declares inline variables of the shared part only once', () => {
    expect(
      branches('    LOOP AT t INTO DATA(row).\n      ADD row TO: a, b.\n    ENDLOOP.', 'AssignmentOperator'),
    ).toEqual([]);
  });

  it('switches the chain as a whole inside a removed body', () => {
    const body = '    IF iv_a = 1.\n      CLEAR: a, b.\n    ENDIF.';
    expect(branches(body, 'BlockStatement', 'AbapClear').length).toBeGreaterThan(2);
  });

  it('leaves chained block headers alone', () => {
    expect(mutate('    IF: a = 1.\n    ENDIF.', 'EqualityOperator', 'BlockStatement')).toEqual([
      expect.stringMatching(/^MethodBodyRemoval/),
      expect.stringMatching(/^MethodBodyRemoval/),
    ]);
  });
});
