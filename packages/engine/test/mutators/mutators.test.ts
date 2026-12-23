// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  AbapProject,
  MutatorFilter,
  MutatorRegistry,
  builtinMutators,
  findMutations,
  type AbapSourceFile,
  type FoundMutation,
} from '@abap/stryker-engine';
import { describeMutation } from './fixture.js';

const classWith = (body: string, extraDefinition = '', name = 'zcl_t') => `CLASS ${name} DEFINITION PUBLIC.
  PUBLIC SECTION.
    METHODS m IMPORTING iv_a TYPE i DEFAULT 1 iv_text TYPE string OPTIONAL RETURNING VALUE(rv) TYPE string.
    ${extraDefinition}
ENDCLASS.

CLASS ${name} IMPLEMENTATION.
  METHOD m.
${body}
  ENDMETHOD.
ENDCLASS.
`;

function find(files: readonly AbapSourceFile[], group?: string, filter = MutatorFilter.everything()): FoundMutation[] {
  const registry =
    group === undefined ? undefined : new MutatorRegistry(builtinMutators.filter((m) => m.name === group));
  const project = AbapProject.fromFiles(files);
  // A snippet abaplint cannot parse would yield no mutations and let "nothing is mutated" tests pass for nothing
  expect(
    project
      .parserIssues()
      .filter((i) => i.getKey() === 'parser_error')
      .map((i) => i.getMessage()),
  ).toEqual([]);
  return findMutations(project, { filter, ...(registry ? { registry } : {}) });
}

/** Mutations of one group (or all) in the body of method `m`, described. */
function mutate(body: string, group?: string, filter?: MutatorFilter): string[] {
  return find([{ path: 'zcl_t.clas.abap', content: classWith(body) }], group, filter).map(describeMutation);
}

describe('findMutations: what is mutated', () => {
  it('leaves declarations alone', () => {
    const body = `    DATA lv_x TYPE string VALUE 'abc'.
    CONSTANTS lc_y TYPE abap_bool VALUE abap_true.
    TYPES ty_z TYPE i.
    FIELD-SYMBOLS <ls_any> TYPE any.
    STATICS sv_count TYPE i.`;
    expect(mutate(body)).toEqual([]);
  });

  it('leaves the definition part alone (default values, METHODS)', () => {
    const files = [
      {
        path: 'zcl_t.clas.abap',
        content: classWith('', 'METHODS n IMPORTING iv_flag TYPE abap_bool DEFAULT abap_true.\n    METHODS o.'),
      },
    ];
    expect(find(files).map(describeMutation)).toEqual([]);
  });

  it('skips test includes, FOR TESTING classes and the switch class', () => {
    const testClass = `CLASS ltc_test DEFINITION FINAL FOR TESTING RISK LEVEL HARMLESS DURATION SHORT.
  PRIVATE SECTION.
    METHODS t FOR TESTING.
ENDCLASS.
CLASS ltc_test IMPLEMENTATION.
  METHOD t.
    DATA(lv_x) = 1 + 2.
  ENDMETHOD.
ENDCLASS.
`;
    const files = [
      { path: 'zcl_t.clas.abap', content: classWith('    rv = 1 + 2.') },
      {
        path: 'zcl_t.clas.testclasses.abap',
        content: testClass.replace('ltc_test', 'ltc_other').replace('ltc_test', 'ltc_other'),
      },
      { path: 'zcl_t.clas.locals_imp.abap', content: testClass },
      { path: 'zcl_stryker_abap.clas.abap', content: classWith('    rv = 1 + 2.', '', 'zcl_stryker_abap') },
    ];
    expect(find(files, 'ArithmeticOperator').map((m) => `${m.file} ${describeMutation(m)}`)).toEqual([
      'zcl_t.clas.abap AdditionNegation: + -> -',
    ]);
  });

  it('mutates local production classes and forms', () => {
    const files = [
      { path: 'zcl_t.clas.abap', content: classWith('') },
      {
        path: 'zcl_t.clas.locals_imp.abap',
        content: `CLASS lcl_helper DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS m RETURNING VALUE(rv) TYPE i.
ENDCLASS.
CLASS lcl_helper IMPLEMENTATION.
  METHOD m.
    rv = 1 - 2.
  ENDMETHOD.
ENDCLASS.
`,
      },
      { path: 'zprog.prog.abap', content: 'REPORT zprog.\nFORM f.\n  DATA lv TYPE i.\n  lv = 3 * 4.\nENDFORM.\n' },
    ];
    expect(find(files, 'ArithmeticOperator').map(describeMutation)).toEqual([
      'SubtractionNegation: - -> +',
      'MultiplicationNegation: * -> /',
    ]);
    expect(find(files, 'BlockStatement').map(describeMutation)).toEqual([
      'MethodBodyRemoval: rv = 1 - 2. -> ',
      'FormBodyRemoval: lv = 3 * 4. -> ',
    ]);
  });

  it('leaves Open SQL to the AbapSql* groups', () => {
    const body = `    DATA lv_x TYPE i.
    DATA lv_y TYPE i.
    SELECT SINGLE carrid FROM scarr WHERE carrid = 'LH' AND carrname <> 'X' INTO @DATA(lv_carrid).`;
    const found = find([{ path: 'zcl_t.clas.abap', content: classWith(body) }]).filter(
      (m) => m.operator !== 'MethodBodyRemoval',
    );
    expect(found.filter((m) => !m.mutatorName.startsWith('AbapSql'))).toEqual([]);
    expect(found.every((m) => m.range.start.line === found[0]?.range.start.line)).toBe(true);
    expect(found.map(describeMutation)).toEqual([
      "ConditionRemoval: carrid = 'LH' AND -> ",
      'EqualityNegation: = -> <>',
      'AndToOr: AND -> OR',
      "ConditionRemoval: AND carrname <> 'X' -> ",
      'InequalityNegation: <> -> =',
    ]);
  });

  it('returns mutations in source order and each (range, replacement) once', () => {
    const found = find([
      { path: 'zcl_t.clas.abap', content: classWith('    IF iv_a < 2 AND iv_a > 0.\n      rv = `x`.\n    ENDIF.') },
    ]);
    const keys = found.map(
      (m) => `${m.range.start.line}:${m.range.start.column}-${m.range.end.line}:${m.range.end.column} ${m.replacement}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
    const positions = found.map((m) => m.range.start.line * 1000 + m.range.start.column);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('marks mutations in block headers with scope block', () => {
    const found = find([
      { path: 'zcl_t.clas.abap', content: classWith('    IF iv_a < 2.\n      rv = `x`.\n    ENDIF.') },
    ]);
    expect(found.find((m) => m.operator === 'LessThanBoundary')?.scope).toBe('block');
    expect(found.find((m) => m.operator === 'FilledStringToEmpty')?.scope).toBe('statement');
  });

  it('marks headers of empty blocks and CASE headers with scope block (abaplint gives them no Body)', () => {
    const scopes = (body: string) =>
      find([{ path: 'zcl_t.clas.abap', content: classWith(body) }])
        .filter((m) => m.mutatorName !== 'BlockStatement' && m.mutatorName !== 'AbapNumericLiteral')
        .map((m) => `${m.operator} ${m.scope}`);
    expect(scopes("    CASE iv_a + 1.\n      WHEN 2.\n        rv = 'x'.\n    ENDCASE.")).toEqual([
      'AdditionNegation block',
      'FilledStringToEmpty statement',
    ]);
    expect(scopes('    IF iv_a < 2.\n    ENDIF.')).toEqual([
      'IfConditionToFalse block',
      'IfConditionToTrue block',
      'LessThanBoundary block',
      'LessThanNegation block',
    ]);
    expect(scopes('    IF iv_a = 1.\n      rv = `x`.\n    ELSEIF iv_a < 2.\n    ENDIF.')).toContain(
      'LessThanBoundary block',
    );
  });

  it('yields a mutant once when two operators make the same change (IfBodyRemoval = SortRemoval)', () => {
    const body = '    DATA lt TYPE STANDARD TABLE OF i WITH EMPTY KEY.\n    IF iv_a = 1.\n      SORT lt.\n    ENDIF.';
    const operators = (filter: MutatorFilter) =>
      find([{ path: 'zcl_t.clas.abap', content: classWith(body) }], undefined, filter)
        .filter((m) => m.original.startsWith('SORT'))
        .map((m) => m.operator);
    expect(operators(MutatorFilter.everything())).toEqual(['IfBodyRemoval']);
    expect(operators(new MutatorFilter({ exclude: ['BlockStatement'] }))).toEqual(['SortRemoval']);
  });
});

describe('findMutations: Stryker and ABAP groups with the same mutation', () => {
  const body = '    IF sy-subrc = 0.\n      rv = `x`.\n    ENDIF.';
  const groupsOf = (filter: MutatorFilter) =>
    find([{ path: 'zcl_t.clas.abap', content: classWith(body) }], undefined, filter)
      .filter((m) => m.original === '=' || m.original === 'sy-subrc = 0')
      .map((m) => `${m.mutatorName}.${describeMutation(m)}`);

  it('keeps the Stryker group, whatever the sort order of the names', () => {
    expect(groupsOf(MutatorFilter.everything())).toEqual([
      'ConditionalExpression.IfConditionToFalse: sy-subrc = 0 -> abap_true = abap_false',
      'ConditionalExpression.IfConditionToTrue: sy-subrc = 0 -> abap_true = abap_true',
      'EqualityOperator.EqualityNegation: = -> <>',
    ]);
  });

  it('keeps the ABAP group when the Stryker group is excluded', () => {
    expect(groupsOf(new MutatorFilter({ exclude: ['ConditionalExpression', 'EqualityOperator'] }))).toEqual([
      'AbapSubrc.SubrcCheckRemoval: sy-subrc = 0 -> abap_true = abap_true',
      'AbapSubrc.SubrcEqualityNegation: = -> <>',
    ]);
  });
});

describe('MutatorFilter', () => {
  const body = '    WHILE iv_a < 2.\n      rv = `x`.\n    ENDWHILE.';
  const operators = (filter: MutatorFilter, group?: string) =>
    [...new Set(mutate(body, group, filter).map((m) => m.split(':')[0]))].sort();

  it('runs everything but the operators that are off by default', () => {
    const ops = operators(new MutatorFilter());
    expect(ops).toContain('WhileConditionToFalse');
    expect(ops).not.toContain('WhileConditionToTrue');
    expect(ops).not.toContain('WhileBodyRemoval');
  });

  it('switches an operator that is off by default on when it is named', () => {
    const ops = operators(
      new MutatorFilter({ include: ['ConditionalExpression', 'ConditionalExpression.WhileConditionToTrue'] }),
    );
    expect(ops).toEqual(['WhileConditionToFalse', 'WhileConditionToTrue']);
  });

  it('does not switch them on with the group name alone', () => {
    expect(operators(new MutatorFilter({ include: ['BlockStatement'] }))).toEqual(['MethodBodyRemoval']);
  });

  it('excludes groups and single operators; exclude wins over include', () => {
    expect(
      operators(
        new MutatorFilter({
          exclude: [
            'BlockStatement',
            'ConditionalExpression',
            'AbapNumericLiteral',
            'EqualityOperator.LessThanNegation',
          ],
        }),
      ),
    ).toEqual(['FilledStringToEmpty', 'LessThanBoundary']);
    expect(
      operators(new MutatorFilter({ include: ['StringLiteral'], exclude: ['StringLiteral.FilledStringToEmpty'] })),
    ).toEqual([]);
    expect(operators(new MutatorFilter({ exclude: ['*'] }))).toEqual([]);
  });

  it('includes nothing that is not listed', () => {
    expect(operators(new MutatorFilter({ include: ['EqualityOperator.LessThanBoundary'] }))).toEqual([
      'LessThanBoundary',
    ]);
  });

  it('treats a mutator without operator names as one unit', () => {
    const plain = { name: 'CustomRule', origin: 'custom' as const, mutate: () => [] };
    expect(new MutatorFilter().isMutatorActive(plain)).toBe(true);
    expect(new MutatorFilter({ exclude: ['CustomRule'] }).isMutatorActive(plain)).toBe(false);
    expect(new MutatorFilter({ include: ['Other'] }).isMutatorActive(plain)).toBe(false);
  });
});

describe('Stryker groups on edge cases', () => {
  it('keeps the case of keyword operators', () => {
    expect(mutate('    IF iv_a lt 2 AND iv_a ne 0.\n    ENDIF.', 'EqualityOperator')).toEqual([
      'LessThanBoundary: lt -> le',
      'LessThanNegation: lt -> ge',
      'InequalityNegation: ne -> eq',
    ]);
    expect(mutate('    DATA lv TYPE i.\n    add 1 to lv.\n    lv = lv mod 2.', 'AssignmentOperator')).toEqual([
      'AddToSubtract: add 1 to -> subtract 1 from',
    ]);
    expect(mutate('    DATA lv TYPE i.\n    lv = lv mod 2.', 'ArithmeticOperator')).toEqual([
      'RemainderToMultiplication: mod -> *',
    ]);
    expect(mutate('    IF iv_a = 1 and iv_a = 2.\n    ENDIF.', 'LogicalOperator')).toEqual(['AndNegation: and -> or']);
  });

  it('knows the alternative spellings =<, => and ><, and leaves string comparisons to the ABAP groups', () => {
    expect(
      mutate("    IF iv_a =< 1 OR iv_a => 2 OR iv_a >< 3 OR iv_text CO 'ab'.\n    ENDIF.", 'EqualityOperator'),
    ).toEqual([
      'LessThanEqualBoundary: =< -> <',
      'LessThanEqualNegation: =< -> >',
      'GreaterThanEqualBoundary: => -> >',
      'GreaterThanEqualNegation: => -> <',
      'InequalityNegation: >< -> =',
    ]);
  });

  it('removes only a NOT that negates a comparison or a parenthesized condition', () => {
    expect(
      mutate(
        '    IF NOT iv_a = 1 OR iv_text IS NOT INITIAL OR iv_a NOT BETWEEN 1 AND 2.\n    ENDIF.',
        'BooleanLiteral',
      ),
    ).toEqual(['NotRemoval: NOT -> ']);
  });

  it('negates abap_true and abap_false only where they are values', () => {
    expect(
      mutate('    DATA(lv_flag) = abap_false.\n    lv_flag = xsdbool( lv_flag = abap_true ).', 'BooleanLiteral'),
    ).toEqual(['FalseNegation: abap_false -> abap_true', 'TrueNegation: abap_true -> abap_false']);
  });

  it('drops a LOOP condition only when there is one', () => {
    const body = '    DATA lt TYPE STANDARD TABLE OF i WITH EMPTY KEY.\n    LOOP AT lt INTO DATA(lv).\n    ENDLOOP.';
    expect(mutate(body, 'ConditionalExpression')).toEqual([]);
  });

  it('does not touch methods of objects that happen to be called like built-in functions', () => {
    const body = `    DATA lo TYPE REF TO zcl_t.
    rv = lo->m( iv_text = to_upper( iv_text ) ).`;
    expect(mutate(body, 'MethodExpression')).toEqual(['ToUpperToLower: to_upper -> to_lower']);
  });

  it('replaces reverse( ) and substring( ) by the val argument, also when it is passed by name', () => {
    expect(mutate('    rv = reverse( val = iv_text ).', 'MethodExpression')).toEqual([
      'ReverseRemoval: reverse( val = iv_text ) -> iv_text',
    ]);
  });

  it('keeps VALUE constructors with BASE, empty ones and mixed bodies', () => {
    const body = `    TYPES ty_t TYPE STANDARD TABLE OF i WITH EMPTY KEY.
    DATA lt TYPE ty_t.
    lt = VALUE #( BASE lt ( 1 ) ).
    lt = VALUE #( ).`;
    expect(mutate(body, 'ArrayDeclaration')).toEqual([]);
    expect(mutate(body, 'ObjectLiteral')).toEqual([]);
  });

  it('leaves boolean characters, regex patterns, text symbols, empty templates and naming literals alone', () => {
    const body = `    DATA lv TYPE c LENGTH 1.
    lv = 'X'.
    lv = ' '.
    IF matches( val = iv_text pcre = \`a+\` ).
    ENDIF.
    rv = 'Text'(001).
    rv = ||.
    AUTHORITY-CHECK OBJECT 'S_CARRID' ID 'ACTVT' FIELD '03'.
    CALL FUNCTION 'Z_FUNCTION'.
    CALL TRANSACTION 'VA01' USING lt_bdc MODE 'N' UPDATE 'S'.
    MESSAGE ID 'ZMSG' TYPE 'E' NUMBER '001' INTO rv.
    MESSAGE e001(zmsg) INTO rv.
    GET PARAMETER ID 'BUK' FIELD rv.`;
    expect(mutate(body, 'StringLiteral')).toEqual([]);
  });

  it('still mutates the text and the values of MESSAGE and the value of SET PARAMETER', () => {
    const body = `    MESSAGE 'Hello' TYPE 'I' DISPLAY LIKE 'E'.
    MESSAGE ID 'ZMSG' TYPE 'E' NUMBER '001' WITH 'a' INTO rv.
    SET PARAMETER ID 'BUK' FIELD 'X100'.`;
    expect(mutate(body, 'StringLiteral')).toEqual([
      "FilledStringToEmpty: 'Hello' -> ''",
      "FilledStringToEmpty: 'a' -> ''",
      "FilledStringToEmpty: 'X100' -> ''",
    ]);
  });

  it('leaves dynamic names in parentheses alone, but not the values next to them', () => {
    const body = `    READ TABLE lt WITH KEY ('NAME') = 'abc' INTO ls.
    SORT lt BY ('NAME').
    CREATE OBJECT lo TYPE ('ZCL_X').
    CALL METHOD lo->('RUN').
    ASSIGN ('LV_X') TO <fs>.`;
    expect(mutate(body, 'StringLiteral')).toEqual(["FilledStringToEmpty: 'abc' -> ''"]);
  });

  it('fills empty character literals', () => {
    expect(mutate("    rv = ''.", 'StringLiteral')).toEqual(["EmptyStringToFilled: '' -> 'Stryker was here!'"]);
  });

  it('keeps the literal kind and its escaping when mutating regular expressions', () => {
    const body = `    FIND REGEX 'it''s\\d' IN iv_text.
    rv = replace( val = iv_text pcre = \`a\`\`+\` with = \`b\` ).
    DATA(lo_regex) = cl_abap_regex=>create_pcre( pattern = \`x*\` ).`;
    expect(mutate(body, 'Regex')).toEqual([
      "PredefinedCharacterClassNegation: 'it''s\\d' -> 'it''s\\D'",
      'QuantifierRemoval: `a``+` -> `a```',
      'QuantifierRemoval: `x*` -> `x`',
    ]);
  });

  it('skips patterns weapon-regex cannot parse', () => {
    expect(mutate('    IF matches( val = iv_text pcre = `(` ).\n    ENDIF.', 'Regex')).toEqual([]);
  });

  it('removes a unary minus but not the sign of a number literal', () => {
    expect(mutate('    DATA lv TYPE i.\n    lv = -1.\n    lv = - lv.', 'UnaryOperator')).toEqual([
      'MinusRemoval: - -> ',
    ]);
  });

  it('empties no empty block and keeps leading declarations of a method', () => {
    const body = `    DATA lv TYPE i.
    IF iv_a = 1.
    ENDIF.
    lv = 2.`;
    expect(mutate(body, 'BlockStatement')).toEqual(['MethodBodyRemoval: IF iv_a = 1. ENDIF. lv = 2. -> ']);
    expect(mutate('    DATA lv TYPE i.', 'BlockStatement')).toEqual([]);
  });

  it('empties ELSEIF, ELSE and CLEANUP bodies', () => {
    const body = `    IF iv_a = 1.
      rv = 'a'.
    ELSEIF iv_a = 2.
      rv = 'b'.
    ELSE.
      rv = 'c'.
    ENDIF.
    TRY.
        rv = 'd'.
      CLEANUP.
        rv = 'e'.
    ENDTRY.`;
    expect(mutate(body, 'BlockStatement').filter((m) => !m.startsWith('MethodBodyRemoval'))).toEqual([
      "IfBodyRemoval: rv = 'a'. -> ",
      "ElseIfBodyRemoval: rv = 'b'. -> ",
      "ElseBodyRemoval: rv = 'c'. -> ",
      "TryBodyRemoval: rv = 'd'. -> ",
      "CleanupBodyRemoval: rv = 'e'. -> ",
    ]);
  });
});
