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
  identifyMutations,
  type AbapSourceFile,
  type FoundMutation,
  type SchemataResult,
} from '@abap/stryker-engine';

const SWITCH_CLASS_FILE: AbapSourceFile = {
  path: 'zcl_stryker_abap.clas.abap',
  content: readFileSync(
    fileURLToPath(new URL('../../../abap-lib/abap/zcl_stryker_abap.clas.abap', import.meta.url)),
    'utf8',
  ),
};

const classWith = (body: string) => `CLASS zcl_t DEFINITION PUBLIC.
  PUBLIC SECTION.
    METHODS m IMPORTING iv_a TYPE i iv_s TYPE string OPTIONAL it_t TYPE string_table OPTIONAL
      RETURNING VALUE(rv) TYPE i.
ENDCLASS.

CLASS zcl_t IMPLEMENTATION.
  METHOD m.
${body}
  ENDMETHOD.
ENDCLASS.
`;

/** Line of the first body line in {@link classWith}. */
const BODY_LINE = classWith('').split('\n').indexOf('  METHOD m.') + 2;

function projectWith(body: string): AbapProject {
  const project = AbapProject.fromFiles([{ path: 'zcl_t.clas.abap', content: classWith(body) }, SWITCH_CLASS_FILE]);
  expect(project.parserIssues().map((i) => i.getMessage())).toEqual([]);
  return project;
}

/** Mutations of the given groups (all operators on), as findMutations returns them. */
function mutationsOf(project: AbapProject, groups: readonly string[]): FoundMutation[] {
  const registry = new MutatorRegistry(builtinMutators.filter((m) => groups.includes(m.name)));
  return findMutations(project, { registry, filter: MutatorFilter.everything() });
}

/** The body of METHOD m in the result, ids replaced by their operator names so the expectations stay readable. */
function bodyOf(result: SchemataResult): string {
  const file = result.files.find((f) => f.path === 'zcl_t.clas.abap')!.content;
  const names = new Map(result.mutants.map((m) => [m.id, m.operator]));
  const body = file.slice(file.indexOf('METHOD m.\n') + 'METHOD m.\n'.length, file.indexOf('  ENDMETHOD.'));
  return body.replace(/original\( '([0-9a-f]+)' \)/g, (_, id: string) => `original( '${names.get(id) ?? id}' )`);
}

function schemata(body: string, groups: readonly string[], select?: (m: FoundMutation) => boolean) {
  const project = projectWith(body);
  const mutations = mutationsOf(project, groups).filter(select ?? (() => true));
  const result = generateSchemata(project, mutations);
  return { result, body: bodyOf(result) };
}

describe('generateSchemata', () => {
  it('wraps a statement: original branch first, then the mutant', () => {
    const { result, body } = schemata('    rv = iv_a + 1.', ['ArithmeticOperator']);
    expect(body).toBe(`    IF zcl_stryker_abap=>original( 'AdditionNegation' ) = abap_true.
    rv = iv_a + 1.
    ELSE.
    rv = iv_a - 1.
    ENDIF.
`);
    expect(result.compileErrors).toEqual([]);
  });

  it('chains several mutants of one statement, each variant with exactly one mutation', () => {
    const { body } = schemata('    rv = iv_a + 1 - 2.', ['ArithmeticOperator']);
    expect(body).toBe(`    IF zcl_stryker_abap=>original( 'AdditionNegation' ) = abap_true.
    IF zcl_stryker_abap=>original( 'SubtractionNegation' ) = abap_true.
    rv = iv_a + 1 - 2.
    ELSE.
    rv = iv_a + 1 + 2.
    ENDIF.
    ELSE.
    rv = iv_a - 1 - 2.
    ENDIF.
`);
  });

  it('switches the whole IF construct for a mutation in an ELSEIF header', () => {
    const { body } = schemata(
      '    IF iv_a = 1.\n      rv = 1.\n    ELSEIF iv_a = 2.\n      rv = 2.\n    ENDIF.',
      ['EqualityOperator'],
      (m) => m.range.start.line === BODY_LINE + 2,
    );
    expect(body).toBe(`    IF zcl_stryker_abap=>original( 'EqualityNegation' ) = abap_true.
    IF iv_a = 1.
      rv = 1.
    ELSEIF iv_a = 2.
      rv = 2.
    ENDIF.
    ELSE.
    IF iv_a = 1.
      rv = 1.
    ELSEIF iv_a <> 2.
      rv = 2.
    ENDIF.
    ENDIF.
`);
  });

  it('switches the whole CASE construct for a mutation in a WHEN header, also with empty bodies', () => {
    const { body, result } = schemata("    CASE iv_s.\n      WHEN 'A'.\n      WHEN OTHERS.\n    ENDCASE.", [
      'StringLiteral',
    ]);
    expect(result.mutants.map((m) => `${m.operator} ${m.scope}`)).toEqual(['FilledStringToEmpty block']);
    expect(body).toBe(`    IF zcl_stryker_abap=>original( 'FilledStringToEmpty' ) = abap_true.
    CASE iv_s.
      WHEN 'A'.
      WHEN OTHERS.
    ENDCASE.
    ELSE.
    CASE iv_s.
      WHEN ''.
      WHEN OTHERS.
    ENDCASE.
    ENDIF.
`);
  });

  it('switches the whole CASE construct for a mutation in the CASE header', () => {
    const { body } = schemata('    CASE iv_a + 1.\n      WHEN 2.\n    ENDCASE.', ['ArithmeticOperator']);
    expect(body).toBe(`    IF zcl_stryker_abap=>original( 'AdditionNegation' ) = abap_true.
    CASE iv_a + 1.
      WHEN 2.
    ENDCASE.
    ELSE.
    CASE iv_a - 1.
      WHEN 2.
    ENDCASE.
    ENDIF.
`);
  });

  it('nests the switch points of inner statements in the original branch of a block switch point only', () => {
    const { body } = schemata(
      '    IF iv_a < 2.\n      rv = iv_a + 1.\n    ENDIF.',
      ['ArithmeticOperator', 'EqualityOperator'],
      (m) => ['LessThanBoundary', 'AdditionNegation'].includes(m.operator),
    );
    expect(body).toBe(`    IF zcl_stryker_abap=>original( 'LessThanBoundary' ) = abap_true.
    IF iv_a < 2.
      IF zcl_stryker_abap=>original( 'AdditionNegation' ) = abap_true.
      rv = iv_a + 1.
      ELSE.
      rv = iv_a - 1.
      ENDIF.
    ENDIF.
    ELSE.
    IF iv_a <= 2.
      rv = iv_a + 1.
    ENDIF.
    ENDIF.
`);
  });

  it('switches exactly the removed statements for body removals', () => {
    const { body } = schemata('    DATA lv TYPE i.\n    lv = 1.\n    rv = lv.', ['BlockStatement']);
    expect(body).toBe(`    DATA lv TYPE i.
    IF zcl_stryker_abap=>original( 'MethodBodyRemoval' ) = abap_true.
    lv = 1.
    rv = lv.
    ELSE.
    ENDIF.
`);
  });

  it('switches the whole CASE construct for the removal of a whole WHEN branch', () => {
    const { body, result } = schemata(
      "    CASE iv_s.\n      WHEN 'A'.\n        rv = 1.\n      WHEN OTHERS.\n        rv = 2.\n    ENDCASE.",
      ['AbapCaseSwitch'],
      (m) => m.operator === 'CaseWhenRemoval',
    );
    expect(result.compileErrors).toEqual([]);
    expect(body).toBe(`    IF zcl_stryker_abap=>original( 'CaseWhenRemoval' ) = abap_true.
    CASE iv_s.
      WHEN 'A'.
        rv = 1.
      WHEN OTHERS.
        rv = 2.
    ENDCASE.
    ELSE.
    CASE iv_s.
      ${''}
      WHEN OTHERS.
        rv = 2.
    ENDCASE.
    ENDIF.
`);
  });

  it('turns inline declarations into references in the mutant branch, but not FOR/LET variables', () => {
    const { body, result } = schemata(
      [
        '    DATA(lv_x) = iv_a + 1.',
        '    LOOP AT it_t ASSIGNING FIELD-SYMBOL(<lv_s>) WHERE table_line IS NOT INITIAL.',
        '      DATA(lt) = VALUE string_table( FOR lv_y IN it_t ( lv_y ) ).',
        '      DATA(lv_n) = CONV i( LET lv_z = 1 IN lv_z ).',
        '    ENDLOOP.',
        '    rv = lv_x.',
      ].join('\n'),
      ['ArithmeticOperator', 'ConditionalExpression'],
      (m) => m.operator !== 'LoopWhereConditionToFalse',
    );
    expect(result.compileErrors).toEqual([]);
    expect(body).toBe(`    IF zcl_stryker_abap=>original( 'AdditionNegation' ) = abap_true.
    DATA(lv_x) = iv_a + 1.
    ELSE.
    lv_x = iv_a - 1.
    ENDIF.
    IF zcl_stryker_abap=>original( 'LoopWhereConditionToTrue' ) = abap_true.
    LOOP AT it_t ASSIGNING FIELD-SYMBOL(<lv_s>) WHERE table_line IS NOT INITIAL.
      DATA(lt) = VALUE string_table( FOR lv_y IN it_t ( lv_y ) ).
      DATA(lv_n) = CONV i( LET lv_z = 1 IN lv_z ).
    ENDLOOP.
    ELSE.
    LOOP AT it_t ASSIGNING <lv_s> .
      lt = VALUE string_table( FOR lv_y IN it_t ( lv_y ) ).
      lv_n = CONV i( LET lv_z = 1 IN lv_z ).
    ENDLOOP.
    ENDIF.
    rv = lv_x.
`);
  });

  it('leaves declarations out of the mutant branch, chained ones as a whole', () => {
    const { body, result } = schemata(
      '    IF iv_a = 1.\n      DATA: lv_a TYPE i,\n            lv_b TYPE i.\n      TYPES ty TYPE i.\n      rv = lv_a + lv_b.\n    ENDIF.',
      ['EqualityOperator'],
    );
    expect(result.compileErrors).toEqual([]);
    expect(body).toContain(`    ELSE.
    IF iv_a <> 1.
      rv = lv_a + lv_b.
    ENDIF.
    ENDIF.`);
  });

  it('turns FINAL( into DATA( so the mutant branch may assign the variable', () => {
    const { body, result } = schemata('    FINAL(lv_x) = iv_a + 1.\n    rv = lv_x.', ['ArithmeticOperator']);
    expect(result.compileErrors).toEqual([]);
    expect(body).toContain('     DATA(lv_x) = iv_a + 1.\n    ELSE.\n    lv_x = iv_a - 1.');
  });

  it('keeps CRLF line ends', () => {
    const project = AbapProject.fromFiles([
      { path: 'zcl_t.clas.abap', content: classWith('    rv = iv_a + 1.').replace(/\n/g, '\r\n') },
      SWITCH_CLASS_FILE,
    ]);
    const result = generateSchemata(project, mutationsOf(project, ['ArithmeticOperator']));
    const file = result.files.find((f) => f.path === 'zcl_t.clas.abap')!.content;
    expect(file).toContain('= abap_true.\r\n    rv = iv_a + 1.\r\n    ELSE.\r\n    rv = iv_a - 1.\r\n    ENDIF.\r\n');
    expect(file.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('reports invalid variants as compile errors and builds in the rest', () => {
    const project = projectWith('    rv = iv_a + 1.\n    rv = rv * 2.');
    const [plus, times] = mutationsOf(project, ['ArithmeticOperator']);
    const broken = { ...plus!, replacement: '+ zz_unknown +' };
    const result = generateSchemata(project, [broken, times!]);
    expect(result.mutants.map((m) => m.operator)).toEqual(['MultiplicationNegation']);
    expect(result.compileErrors.map((e) => [e.operator, e.reason])).toEqual([
      ['AdditionNegation', expect.stringContaining('check_syntax')],
    ]);
    const rebuilt = AbapProject.fromFiles(result.files);
    expect(rebuilt.parserIssues()).toEqual([]);
    expect(result.files.find((f) => f.path === 'zcl_t.clas.abap')!.content).not.toContain('zz_unknown');
  });

  it('reports a parser error in a variant as compile error', () => {
    const project = projectWith('    rv = iv_a + 1.');
    const [plus] = mutationsOf(project, ['ArithmeticOperator']);
    const result = generateSchemata(project, [{ ...plus!, replacement: ') (' }]);
    expect(result.mutants).toEqual([]);
    expect(result.compileErrors.map((e) => e.reason)).toEqual([expect.stringContaining('parser_error')]);
  });

  it('builds nothing in and validates nothing without mutations', () => {
    const project = projectWith('    rv = iv_a + 1.');
    const result = generateSchemata(project, []);
    expect(result.mutants).toEqual([]);
    expect(result.files.find((f) => f.path === 'zcl_t.clas.abap')!.content).toBe(classWith('    rv = iv_a + 1.'));
  });

  it('refuses a project without the switch class', () => {
    const project = AbapProject.fromFiles([{ path: 'zcl_t.clas.abap', content: classWith('    rv = iv_a + 1.') }]);
    expect(() => generateSchemata(project, mutationsOf(project, ['ArithmeticOperator']))).toThrow(
      /switch class ZCL_STRYKER_ABAP is missing/,
    );
  });

  it('leaves an object with syntax errors unmutated, reports it once and mutates the others', () => {
    const broken = classWith('    rv = iv_a + 1.\n    rv = zz_unknown.');
    const good = classWith('    rv = iv_a + 1.').replaceAll('zcl_t', 'zcl_good');
    const project = AbapProject.fromFiles([
      { path: 'zcl_t.clas.abap', content: broken },
      { path: 'zcl_good.clas.abap', content: good },
      SWITCH_CLASS_FILE,
    ]);
    const result = generateSchemata(project, mutationsOf(project, ['ArithmeticOperator']));
    expect(result.invalidObjects).toEqual([
      { type: 'CLAS', name: 'ZCL_T', reason: expect.stringContaining('zz_unknown') as string },
    ]);
    expect(result.files.find((f) => f.path === 'zcl_t.clas.abap')!.content).toBe(broken);
    expect(result.mutants.map((m) => m.file)).toEqual(['zcl_good.clas.abap']);
    expect(result.compileErrors).toEqual([]);
  });
});

describe('generateSchemata: validation and edge cases', () => {
  const fileOf = (result: SchemataResult) => result.files.find((f) => f.path === 'zcl_t.clas.abap')!.content;

  it('builds invalid variants in without validation', () => {
    const project = projectWith('    rv = iv_a + 1.');
    const [plus] = mutationsOf(project, ['ArithmeticOperator']);
    const result = generateSchemata(project, [{ ...plus!, replacement: '+ zz_unknown +' }], { validate: false });
    expect(result.mutants).toHaveLength(1);
    expect(result.compileErrors).toEqual([]);
    expect(fileOf(result)).toContain('zz_unknown');
  });

  it('finds invalid variants in the assembled result, the innermost one first', () => {
    const project = projectWith('    IF iv_a < 2.\n      rv = iv_a + 1.\n    ENDIF.\n    rv = rv * 2.');
    const mutations = mutationsOf(project, ['ArithmeticOperator', 'EqualityOperator']).filter((m) =>
      ['LessThanBoundary', 'AdditionNegation', 'MultiplicationNegation'].includes(m.operator),
    );
    const broken = mutations.map((m) =>
      m.operator === 'AdditionNegation'
        ? { ...m, replacement: '+ zz_unknown +' }
        : m.operator === 'MultiplicationNegation'
          ? { ...m, replacement: ') (' }
          : m,
    );
    const result = generateSchemata(project, broken);
    expect(result.mutants.map((m) => m.operator)).toEqual(['LessThanBoundary']);
    expect(result.compileErrors.map((e) => [e.operator, e.reason.split(' ')[0]])).toEqual([
      ['AdditionNegation', 'check_syntax'],
      ['MultiplicationNegation', 'parser_error'],
    ]);
    expect(AbapProject.fromFiles(result.files).parserIssues()).toEqual([]);
  });

  it('rejects a mutation that spans parts of two statements', () => {
    const project = projectWith('    rv = 1.\n    rv = 2.');
    const [template] = mutationsOf(project, ['BlockStatement']);
    const across = {
      ...template!,
      range: { start: { line: BODY_LINE, column: 10 }, end: { line: BODY_LINE + 1, column: 10 } },
      replacement: 'x',
    };
    const result = generateSchemata(project, [across]);
    expect(result.compileErrors.map((e) => e.reason)).toEqual(['The mutation is not inside one statement']);
    expect(fileOf(result)).toBe(classWith('    rv = 1.\n    rv = 2.'));
  });

  it('rejects a switch point that would overlap another one', () => {
    const project = projectWith('    rv = 1.\n    rv = 2.\n    rv = 3.');
    const [template] = mutationsOf(project, ['BlockStatement']);
    const lines = (from: number, to: number) => ({
      ...template!,
      operator: `Lines${from}To${to}`,
      range: { start: { line: BODY_LINE + from, column: 5 }, end: { line: BODY_LINE + to, column: 12 } },
      replacement: '',
    });
    const result = generateSchemata(project, [lines(0, 1), lines(1, 2)]);
    expect(result.mutants.map((m) => m.operator)).toEqual(['Lines0To1']);
    expect(result.compileErrors.map((e) => [e.operator, e.reason])).toEqual([
      ['Lines1To2', 'Its switch point would overlap another switch point'],
    ]);
  });

  it('does not indent the generated lines of a unit that shares its line with other code', () => {
    const { body } = schemata('    IF iv_a = 1. rv = iv_a + 1. ENDIF.', ['ArithmeticOperator']);
    expect(body).toBe(`    IF iv_a = 1. IF zcl_stryker_abap=>original( 'AdditionNegation' ) = abap_true.
rv = iv_a + 1.
ELSE.
rv = iv_a - 1.
ENDIF. ENDIF.
`);
  });

  it('removes a declaration line completely with CRLF, but keeps a comment behind a declaration', () => {
    const body =
      '    IF iv_a = 1.\n      DATA lv_a TYPE i.  \n      DATA lv_b TYPE i. " keep\n      rv = lv_a + lv_b.\n    ENDIF.';
    const project = AbapProject.fromFiles([
      { path: 'zcl_t.clas.abap', content: classWith(body).replace(/\n/g, '\r\n') },
      SWITCH_CLASS_FILE,
    ]);
    const result = generateSchemata(project, mutationsOf(project, ['EqualityOperator']));
    expect(fileOf(result)).toContain(
      '    ELSE.\r\n    IF iv_a <> 1.\r\n       " keep\r\n      rv = lv_a + lv_b.\r\n    ENDIF.\r\n    ENDIF.\r\n',
    );
  });

  it('returns the files sorted by path', () => {
    const project = AbapProject.fromFiles([
      { path: 'zcl_t.clas.abap', content: classWith('    rv = iv_a + 1.') },
      { path: 'zcl_a.clas.abap', content: classWith('    rv = iv_a.').replace(/zcl_t/g, 'zcl_a') },
      SWITCH_CLASS_FILE,
    ]);
    const result = generateSchemata(project, mutationsOf(project, ['ArithmeticOperator']));
    expect(result.files.map((f) => f.path)).toEqual([
      'zcl_a.clas.abap',
      'zcl_stryker_abap.clas.abap',
      'zcl_t.clas.abap',
    ]);
  });
});

describe('generateSchemata with dependencies', () => {
  const DEP: AbapSourceFile = {
    path: 'deps/zcl_dep.clas.abap',
    content: `CLASS zcl_dep DEFINITION PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS twice IMPORTING iv TYPE i RETURNING VALUE(rv) TYPE i.
ENDCLASS.
CLASS zcl_dep IMPLEMENTATION.
  METHOD twice.
    rv = iv * 2.
  ENDMETHOD.
ENDCLASS.
`,
  };
  const body = '    rv = zcl_dep=>twice( iv_a + 1 ).';
  /** The project without the dependency: abaplint parses it, only the syntax check misses ZCL_DEP. */
  const projectUsing = (text: string) =>
    AbapProject.fromFiles([{ path: 'zcl_t.clas.abap', content: classWith(text) }, SWITCH_CLASS_FILE]);

  it('needs the dependency for the syntax check', () => {
    const project = projectUsing(body);
    const result = generateSchemata(project, mutationsOf(project, ['ArithmeticOperator']));
    expect(result.mutants).toEqual([]);
    expect(result.invalidObjects).toEqual([
      { type: 'CLAS', name: 'ZCL_T', reason: expect.stringMatching(/ZCL_DEP/i) as string },
    ]);
  });

  it('checks against the dependency but neither mutates nor returns it', () => {
    const project = projectUsing(body);
    const result = generateSchemata(project, mutationsOf(project, ['ArithmeticOperator']), { dependencies: [DEP] });
    expect(result.compileErrors).toEqual([]);
    expect(result.mutants.map((m) => m.operator)).toEqual(['AdditionNegation']);
    expect(result.files.map((f) => f.path)).toEqual(['zcl_stryker_abap.clas.abap', 'zcl_t.clas.abap']);
  });

  it('ignores a dependency file the project has itself', () => {
    const project = projectUsing(body);
    const result = generateSchemata(project, mutationsOf(project, ['ArithmeticOperator']), {
      dependencies: [DEP, { ...SWITCH_CLASS_FILE, path: 'deps/zcl_stryker_abap.clas.abap' }],
    });
    expect(result.compileErrors).toEqual([]);
    expect(result.mutants).toHaveLength(1);
  });
});

describe('identifyMutations', () => {
  it('gives stable 12-digit hex ids that do not depend on other operators', () => {
    const project = projectWith('    IF iv_a < 2.\n      rv = 1.\n    ENDIF.');
    const all = identifyMutations(mutationsOf(project, ['EqualityOperator']));
    expect(all.filter((m) => !/^[0-9a-f]{12}$/.test(m.id))).toEqual([]);
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length);
    const negation = all.find((m) => m.operator === 'LessThanNegation')!;
    const alone = identifyMutations([negation]);
    expect(alone[0]!.id).toBe(negation.id);
    expect(identifyMutations(mutationsOf(project, ['EqualityOperator'])).map((m) => m.id)).toEqual(
      all.map((m) => m.id),
    );
  });

  it('tells apart mutations that differ only in the replacement', () => {
    const project = projectWith('    rv = iv_a + 1.');
    const [m] = mutationsOf(project, ['ArithmeticOperator']);
    const [a, b] = identifyMutations([m!, { ...m!, replacement: '*' }]);
    expect(a!.id).not.toBe(b!.id);
  });

  const idsOf = (body: string) =>
    identifyMutations(mutationsOf(projectWith(body), ['ArithmeticOperator'])).map((m) => m.id);

  it('keeps the ids when lines are added above or the statement is reformatted', () => {
    const ids = idsOf('    rv = iv_a + 1.');
    expect(ids).toHaveLength(1);
    expect(idsOf('    " a new comment\n\n    rv = iv_a + 1.')).toEqual(ids);
    expect(idsOf('    rv =\n      iv_a   +   1 .')).toEqual(ids);
  });

  it('keeps the id of a body removal when the body is re-indented', () => {
    const removal = (body: string) =>
      identifyMutations(mutationsOf(projectWith(body), ['BlockStatement']))
        .filter((m) => m.operator === 'IfBodyRemoval')
        .map((m) => m.id);
    const ids = removal('    IF iv_a > 1.\n      rv = 1.\n      rv = 2.\n    ENDIF.');
    expect(ids).toHaveLength(1);
    expect(removal('    IF iv_a > 1.\n        rv = 1.\n\n        rv = 2.\n    ENDIF.')).toEqual(ids);
  });

  it('numbers the same statement twice in one method and changes the id with the statement', () => {
    const [first, second] = idsOf('    rv = iv_a + 1.\n    rv = iv_a + 1.');
    expect(first).not.toBe(second);
    expect(idsOf('    rv = iv_a + 1.')).toEqual([first]);
    expect(idsOf('    rv = iv_a + 2.')).not.toEqual([first]);
  });

  it('tells apart the same statement in two methods and records the code unit', () => {
    const source = `CLASS zcl_t DEFINITION PUBLIC.
  PUBLIC SECTION.
    METHODS a RETURNING VALUE(rv) TYPE i.
    METHODS b RETURNING VALUE(rv) TYPE i.
ENDCLASS.
CLASS zcl_t IMPLEMENTATION.
  METHOD a.
    rv = rv + 1.
  ENDMETHOD.
  METHOD b.
    rv = rv + 1.
  ENDMETHOD.
ENDCLASS.
`;
    const project = AbapProject.fromFiles([{ path: 'zcl_t.clas.abap', content: source }]);
    const ms = identifyMutations(mutationsOf(project, ['ArithmeticOperator']));
    expect(ms.map((m) => [m.codeUnit, m.statement])).toEqual([
      ['ZCL_T=>A', 'rv = rv + 1 .'],
      ['ZCL_T=>B', 'rv = rv + 1 .'],
    ]);
    expect(ms[0]!.id).not.toBe(ms[1]!.id);
  });

  it('names FORM code units', () => {
    const project = AbapProject.fromFiles([
      { path: 'zprog.prog.abap', content: 'REPORT zprog.\nFORM run.\n  DATA lv TYPE i.\n  lv = lv + 1.\nENDFORM.\n' },
    ]);
    expect(mutationsOf(project, ['ArithmeticOperator']).map((m) => m.codeUnit)).toEqual(['FORM RUN']);
  });
});
