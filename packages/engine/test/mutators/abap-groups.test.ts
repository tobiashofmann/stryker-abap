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
  type AbapSourceFile,
} from '@abap/stryker-engine';
import { describeMutation } from './fixture.js';

/**
 * Edge cases of the ABAP specific groups: each guard once on the side where it fires and once on the side
 * where it must not, because the result would be invalid ABAP or an equivalent mutant. The fixture covers the
 * firing side of every table 2 row; these snippets cover the rest.
 */

const SWITCH_CLASS_FILE: AbapSourceFile = {
  path: 'zcl_stryker_abap.clas.abap',
  content: readFileSync(
    fileURLToPath(new URL('../../../abap-lib/abap/zcl_stryker_abap.clas.abap', import.meta.url)),
    'utf8',
  ),
};

const classWith = (body: string) => `CLASS zcl_t DEFINITION PUBLIC.
  PUBLIC SECTION.
    METHODS m IMPORTING iv_a TYPE i iv_s TYPE string it_t TYPE string_table OPTIONAL
      RETURNING VALUE(rv) TYPE i.
ENDCLASS.

CLASS zcl_t IMPLEMENTATION.
  METHOD m.
${body}
  ENDMETHOD.
ENDCLASS.
`;

function project(body: string): AbapProject {
  const p = AbapProject.fromFiles([{ path: 'zcl_t.clas.abap', content: classWith(body) }, SWITCH_CLASS_FILE]);
  // A snippet abaplint cannot parse would yield nothing and let "does not fire" pass for nothing
  expect(
    p
      .parserIssues()
      .filter((i) => i.getKey() === 'parser_error')
      .map((i) => i.getMessage()),
  ).toEqual([]);
  return p;
}

/** Mutations of one group in the snippet, described (`Operator: original -> replacement`). */
function mutate(body: string, group: string): string[] {
  const registry = new MutatorRegistry(builtinMutators.filter((m) => m.name === group));
  return findMutations(project(body), { registry, filter: MutatorFilter.everything() }).map(describeMutation);
}

/** Builds every mutation of the group in and returns the compile errors (the snippet must be free of errors). */
function compileErrors(body: string, group: string): string[] {
  const p = project(body);
  expect(p.parserIssues().map((i) => i.getMessage())).toEqual([]);
  const registry = new MutatorRegistry(builtinMutators.filter((m) => m.name === group));
  const mutations = findMutations(p, { registry, filter: MutatorFilter.everything() });
  expect(mutations.length).toBeGreaterThan(0);
  return generateSchemata(p, mutations).compileErrors.map((e) => `${e.operator}: ${e.reason}`);
}

describe('AbapFlowControl', () => {
  it('turns EXIT into CONTINUE only inside a loop', () => {
    expect(mutate('    DO 3 TIMES.\n      EXIT.\n    ENDDO.', 'AbapFlowControl')).toEqual([
      'ExitToContinue: EXIT -> CONTINUE',
    ]);
    expect(mutate('    IF iv_a > 1.\n      EXIT.\n    ENDIF.\n    rv = 1.', 'AbapFlowControl')).toEqual([]);
    expect(
      compileErrors('    WHILE iv_a > rv.\n      rv = rv + 1.\n      exit.\n    ENDWHILE.', 'AbapFlowControl'),
    ).toEqual([]);
  });

  it('removes RETURN, but not as the last statement of the method (equivalent)', () => {
    expect(mutate('    if iv_a > 1.\n      return.\n    endif.\n    rv = 1.', 'AbapFlowControl')).toEqual([
      'ReturnRemoval: return. -> ',
    ]);
    expect(mutate('    rv = 1.\n    RETURN.', 'AbapFlowControl')).toEqual([]);
  });
});

describe('AbapException', () => {
  const tryWith = (catches: string) => `    TRY.\n        rv = 1 / iv_a.\n${catches}    ENDTRY.`;

  it('widens only the last CATCH of a TRY, else a later CATCH would be unreachable', () => {
    const body = tryWith(
      '      CATCH cx_sy_zerodivide.\n        rv = -1.\n      CATCH cx_sy_arithmetic_overflow.\n        rv = -2.\n',
    );
    expect(mutate(body, 'AbapException')).toEqual(['CatchToCxRoot: cx_sy_arithmetic_overflow -> cx_root']);
    expect(compileErrors(body, 'AbapException')).toEqual([]);
  });

  it('widens CATCH … INTO DATA( ), not INTO a variable typed for the specific class', () => {
    expect(mutate(tryWith('      CATCH cx_sy_zerodivide INTO DATA(lx).\n        rv = -1.\n'), 'AbapException')).toEqual(
      ['CatchToCxRoot: cx_sy_zerodivide -> cx_root'],
    );
    const typed = `    DATA lx TYPE REF TO cx_sy_zerodivide.\n${tryWith('      CATCH cx_sy_zerodivide INTO lx.\n        rv = -1.\n')}`;
    expect(mutate(typed, 'AbapException')).toEqual([]);
    expect(mutate(tryWith('      CATCH cx_root.\n        rv = -1.\n'), 'AbapException')).toEqual([]);
  });

  it('removes RAISE EXCEPTION in all its forms, lower case too', () => {
    expect(mutate('    raise exception new cx_sy_zerodivide( ).', 'AbapException')).toEqual([
      'RaiseRemoval: raise exception new cx_sy_zerodivide( ). -> ',
    ]);
  });
});

describe('AbapCaseSwitch', () => {
  it('removes a WHEN branch only if the CASE has another branch', () => {
    expect(mutate("    CASE iv_s.\n      WHEN 'A'.\n        rv = 1.\n    ENDCASE.", 'AbapCaseSwitch')).toEqual([]);
    const body = "    case iv_s.\n      when 'A'.\n        rv = 1.\n      when 'B'.\n        rv = 2.\n    endcase.";
    expect(mutate(body, 'AbapCaseSwitch')).toEqual([
      "CaseWhenRemoval: when 'A'. rv = 1. -> ",
      "CaseWhenRemoval: when 'B'. rv = 2. -> ",
    ]);
    expect(compileErrors(body, 'AbapCaseSwitch')).toEqual([]);
  });

  it('removes a WHEN of SWITCH only if there is another one, and the ELSE value', () => {
    expect(mutate("    rv = SWITCH #( iv_s WHEN 'A' THEN 1 ELSE 2 ).", 'AbapCaseSwitch')).toEqual([
      'ElseValueRemoval: ELSE 2 -> ',
    ]);
    expect(mutate("    rv = SWITCH #( iv_s WHEN 'A' THEN 1 ).", 'AbapCaseSwitch')).toEqual([]);
  });
});

describe('AbapPattern', () => {
  it.each([["'*abc*'"], ["'a#*'"], ["'*'"], ['iv_s']])('leaves CP %s alone', (operand) => {
    expect(mutate(`    IF iv_s CP ${operand}.\n      rv = 1.\n    ENDIF.`, 'AbapPattern')).toEqual([]);
  });

  it('moves the wildcard of NP and of string literals', () => {
    expect(mutate('    IF iv_s NP `ab*`.\n      rv = 1.\n    ENDIF.', 'AbapPattern')).toEqual([
      'PrefixToSuffix: `ab*` -> `*ab`',
    ]);
  });
});

describe('AbapSubrc', () => {
  it('only checks of sy-subrc against 0, keyword operators in their case', () => {
    expect(mutate('    IF sy-subrc = 4.\n      rv = 1.\n    ENDIF.', 'AbapSubrc')).toEqual([]);
    expect(mutate('    if sy-subrc ne 0.\n      rv = 1.\n    endif.', 'AbapSubrc')).toEqual([
      'SubrcCheckRemoval: sy-subrc ne 0 -> abap_true = abap_true',
      'SubrcInequalityNegation: ne -> eq',
    ]);
  });
});

describe('AbapBoolFunction and AbapItabRead: keyword case', () => {
  it('negates a compound condition with NOT ( … ) in the case of the statement', () => {
    expect(mutate('    rv = xsdbool( iv_a > 1 and iv_a < 5 ).', 'AbapBoolFunction')).toEqual([
      'ConditionNegation: iv_a > 1 and iv_a < 5 -> not ( iv_a > 1 and iv_a < 5 )',
    ]);
    expect(mutate('    rv = xsdbool( iv_s IS INITIAL ).', 'AbapBoolFunction')).toEqual([
      'ConditionNegation: IS INITIAL -> IS NOT INITIAL',
    ]);
  });

  it('writes NOT before line_exists( ) like the other keywords', () => {
    expect(mutate('    if line_exists( it_t[ 1 ] ).\n      rv = 1.\n    endif.', 'AbapItabRead')).toEqual([
      'LineExistsNegation: line_exists( it_t[ 1 ] ) -> not line_exists( it_t[ 1 ] )',
      'FirstToLastLine: 1 -> lines( it_t )',
    ]);
  });
});

describe('AbapNumericLiteral and AbapLoopBoundary', () => {
  it('changes integer constants, not offsets and lengths', () => {
    expect(mutate('    rv = strlen( iv_s+1(2) ).', 'AbapNumericLiteral')).toEqual([]);
    expect(mutate('    rv = -1.', 'AbapNumericLiteral')).toEqual([
      'NumberDecrement: -1 -> -2',
      'NumberIncrement: -1 -> 0',
    ]);
  });

  it('leaves literal loop counts to AbapNumericLiteral', () => {
    expect(mutate('    DO 3 TIMES.\n      rv = rv + 1.\n    ENDDO.', 'AbapLoopBoundary')).toEqual([]);
    expect(compileErrors('    DO iv_a TIMES.\n      rv = rv + 1.\n    ENDDO.', 'AbapLoopBoundary')).toEqual([]);
  });
});

describe('AbapRounding', () => {
  it('changes the rounding mode only when it is given', () => {
    expect(mutate('    rv = round( val = iv_a dec = 2 mode = cl_abap_math=>round_floor ).', 'AbapRounding')).toEqual([
      'RoundToTrunc: round( val = iv_a dec = 2 mode = cl_abap_math=>round_floor ) -> trunc( iv_a )',
      'RoundingModeChange: cl_abap_math=>round_floor -> cl_abap_math=>round_ceiling',
    ]);
    expect(mutate('    rv = round( val = iv_a dec = 0 ).', 'AbapRounding')).toEqual([
      'RoundToTrunc: round( val = iv_a dec = 0 ) -> trunc( iv_a )',
    ]);
  });
});

describe('AbapItabModify', () => {
  it('does not remove an APPEND that declares a field symbol, nor swap its special forms', () => {
    expect(
      mutate('    APPEND INITIAL LINE TO it_t ASSIGNING FIELD-SYMBOL(<lv>).\n    <lv> = iv_s.', 'AbapItabModify'),
    ).toEqual([]);
  });

  it('turns INSERT … INDEX n into APPEND only for INDEX 1', () => {
    expect(mutate('    DATA(lt) = it_t.\n    INSERT iv_s INTO lt INDEX 2.', 'AbapItabModify')).toEqual([
      'InsertRemoval: INSERT iv_s INTO lt INDEX 2. -> ',
    ]);
  });

  it('keeps the case of the keywords', () => {
    expect(mutate('    data(lt) = it_t.\n    append iv_s to lt.', 'AbapItabModify')).toEqual([
      'AppendToInsertFirst: append iv_s to lt -> insert iv_s into lt index 1',
      'AppendRemoval: append iv_s to lt. -> ',
    ]);
  });
});

describe('AbapSideEffect', () => {
  it("changes MESSAGE … TYPE 'E' and lower case e001, not other types", () => {
    expect(mutate("    MESSAGE iv_s TYPE 'E'.", 'AbapSideEffect')).toEqual([
      "ErrorToInfo: 'E' -> 'I'",
      "ErrorToWarning: 'E' -> 'W'",
    ]);
    expect(mutate("    MESSAGE iv_s TYPE 'I'.", 'AbapSideEffect')).toEqual([]);
    expect(mutate('    MESSAGE i001(00) INTO DATA(lv).', 'AbapSideEffect')).toEqual([]);
    expect(mutate('    message e001(00) into data(lv).', 'AbapSideEffect')).toEqual([
      'ErrorToInfo: e001 -> i001',
      'ErrorToWarning: e001 -> w001',
    ]);
  });
});

describe('Open SQL groups', () => {
  it('mutate WHERE and ON, and remove operands of AND only', () => {
    const body = `    SELECT COUNT(*) FROM scarr AS c JOIN spfli AS p ON p~carrid = c~carrid
      WHERE c~carrid = 'LH' OR c~carrid = 'AA' INTO @rv.`;
    expect(mutate(body, 'AbapSqlWhere')).toEqual([
      'EqualityNegation: = -> <>',
      'EqualityNegation: = -> <>',
      'OrToAnd: OR -> AND',
      'EqualityNegation: = -> <>',
    ]);
    expect(mutate(body, 'AbapSqlJoin')).toEqual(['InnerToLeftOuter: JOIN -> LEFT OUTER JOIN']);
  });

  it('leave COUNT(*) alone and swap COUNT( DISTINCT … )', () => {
    expect(mutate('    SELECT COUNT(*) FROM scarr INTO @rv.', 'AbapSqlAggregate')).toEqual([]);
    expect(mutate('    SELECT COUNT( DISTINCT carrid ) FROM scarr INTO @rv.', 'AbapSqlAggregate')).toEqual([
      'CountToSum: COUNT -> SUM',
    ]);
  });

  it('do not turn SELECT SINGLE with an inline declaration into a loop', () => {
    expect(mutate("    SELECT SINGLE carrid FROM scarr WHERE carrid = 'LH' INTO @DATA(lv).", 'AbapSqlResult')).toEqual(
      [],
    );
    expect(
      mutate('    SELECT carrid FROM scarr ORDER BY carrid INTO TABLE @DATA(lt) UP TO 1 ROWS.', 'AbapSqlResult'),
    ).toEqual([
      'DefaultToDescending: carrid -> carrid DESCENDING',
      'UpToRowsDecrement: 1 -> 0',
      'UpToRowsIncrement: 1 -> 2',
    ]);
  });

  it('remove the empty check only before FOR ALL ENTRIES on the same table', () => {
    const select = (table: string) => `    IF it_t IS NOT INITIAL.
      SELECT carrid FROM scarr FOR ALL ENTRIES IN @${table} WHERE carrid = @${table}-table_line
        INTO TABLE @DATA(lt).
    ENDIF.`;
    expect(mutate(select('it_t'), 'AbapForAllEntries')).toEqual([
      'EmptyCheckRemoval: it_t IS NOT INITIAL -> abap_true = abap_true',
    ]);
    expect(mutate(`    DATA(lt_other) = it_t.\n${select('lt_other')}`, 'AbapForAllEntries')).toEqual([]);
  });
});

describe('strlen( ) and lines( ) → 0', () => {
  it('replaces the call wherever its value is used', () => {
    expect(mutate('    rv = strlen( iv_s ) + 1.', 'AbapStringFunction')).toEqual(['StrlenToZero: strlen( iv_s ) -> 0']);
    expect(mutate('    IF strlen( iv_s ) > 3.\n      rv = 1.\n    ENDIF.', 'AbapStringFunction')).toEqual([
      'StrlenToZero: strlen( iv_s ) -> 0',
    ]);
    expect(mutate('    rv = LINES( it_t ).', 'AbapItabRead')).toEqual(['LinesToZero: LINES( it_t ) -> 0']);
    expect(mutate('    DO lines( it_t ) TIMES.\n      rv = 1.\n    ENDDO.', 'AbapItabRead')).toEqual([
      'LinesToZero: lines( it_t ) -> 0',
    ]);
  });

  it('leaves comparisons with 0 and the last line to the groups that already mutate them', () => {
    expect(mutate('    IF strlen( iv_s ) > 0.\n      rv = 1.\n    ENDIF.', 'AbapStringFunction')).toEqual([]);
    expect(mutate('    IF 0 = lines( it_t ).\n      rv = 1.\n    ENDIF.', 'AbapItabRead')).toEqual([]);
    expect(mutate('    rv = it_t[ lines( it_t ) ].', 'AbapItabRead')).toEqual(['LastToFirstLine: lines( it_t ) -> 1']);
    expect(mutate('    rv = it_t[ lines( it_t ) - 1 ].', 'AbapItabRead')).toEqual(['LinesToZero: lines( it_t ) -> 0']);
  });

  it('does not touch methods with the same name', () => {
    const body = '    rv = zcl_x=>lines( ) + zcl_x=>strlen( ).';
    expect(mutate(body, 'AbapItabRead')).toEqual([]);
    expect(mutate(body, 'AbapStringFunction')).toEqual([]);
  });
});
