// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import path from 'node:path';
import { Expressions, Version } from '@abaplint/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { AbapProject, rangeOf, type AbapStatement } from '@abap/stryker-engine';

const FIXTURE_DIR = path.resolve(import.meta.dirname, '../../../fixtures/mutation-targets');

const SAMPLE = `CLASS zcl_sample DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    METHODS add IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv) TYPE i.
ENDCLASS.

CLASS zcl_sample IMPLEMENTATION.
  METHOD add.
    " a comment
    rv = iv_a +
         iv_b.
  ENDMETHOD.
ENDCLASS.
`;

describe('AbapProject on in-memory sources', () => {
  const project = AbapProject.fromFiles([{ path: 'src/zcl_sample.clas.abap', content: SAMPLE }]);
  const statements = [...project.statements()];

  it('lists the object with its files', () => {
    expect(project.objects()).toEqual([{ type: 'CLAS', name: 'ZCL_SAMPLE', files: ['src/zcl_sample.clas.abap'] }]);
  });

  it('yields statements in source order, without comments', () => {
    expect(statements.map((s) => s.type)).toEqual([
      'ClassDefinition',
      'Public',
      'MethodDef',
      'EndClass',
      'ClassImplementation',
      'MethodImplementation',
      'Move',
      'EndMethod',
      'EndClass',
    ]);
  });

  it('reports object, file, normalized text and a multi-line range of the original source', () => {
    const move = statements.find((s) => s.type === 'Move');
    expect(move).toMatchObject({
      objectType: 'CLAS',
      objectName: 'ZCL_SAMPLE',
      file: 'src/zcl_sample.clas.abap',
      text: 'rv = iv_a + iv_b.',
      range: { start: { line: 9, column: 5 }, end: { line: 10, column: 15 } },
    });
  });

  it('has no parser issues for valid source', () => {
    expect(project.parserIssues()).toEqual([]);
  });

  it('reports parser errors and skips unparsable statements', () => {
    const broken = AbapProject.fromFiles([
      { path: 'zcl_sample.clas.abap', content: SAMPLE.replace('rv = iv_a +', 'rv = = iv_a +') },
    ]);
    expect(broken.parserIssues().map((i) => i.getKey())).toEqual(['parser_error']);
    expect(broken.unparsedStatements()).toEqual([{ file: 'zcl_sample.clas.abap', lines: [9] }]);
    expect(project.unparsedStatements()).toEqual([]);
    expect([...broken.statements()].some((s) => s.type === 'Move')).toBe(false);
  });

  it('reports syntax errors but still yields the statement', () => {
    const broken = AbapProject.fromFiles([
      { path: 'zcl_sample.clas.abap', content: SAMPLE.replace('iv_b.', 'iv_unknown.') },
    ]);
    expect(broken.parserIssues().map((i) => i.getKey())).toEqual(['check_syntax']);
    expect([...broken.statements()].some((s) => s.type === 'Move')).toBe(true);
  });

  it('computes the range of a single token', () => {
    const move = statements.find((s) => s.type === 'Move');
    const lastToken = move?.node.getLastToken();
    expect(lastToken && rangeOf(lastToken)).toEqual({
      start: { line: 10, column: 14 },
      end: { line: 10, column: 15 },
    });
  });

  it('runs only the rules that decide whether source is usable, no style rules', () => {
    expect(Object.keys(project.registry.getConfig().get().rules as object)).toEqual(['parser_error', 'check_syntax']);
  });
});

describe('AbapProject options and ordering', () => {
  const classSource = (name: string) =>
    `CLASS ${name} DEFINITION PUBLIC FINAL CREATE PUBLIC.\nENDCLASS.\nCLASS ${name} IMPLEMENTATION.\nENDCLASS.\n`;

  it('sorts objects by type, then by name', () => {
    const project = AbapProject.fromFiles([
      { path: 'zif_b.intf.abap', content: 'INTERFACE zif_b PUBLIC.\nENDINTERFACE.\n' },
      { path: 'zcl_b.clas.abap', content: classSource('zcl_b') },
      { path: 'zcl_a.clas.abap', content: classSource('zcl_a') },
    ]);

    expect(project.objects().map((o) => `${o.type} ${o.name}`)).toEqual(['CLAS ZCL_A', 'CLAS ZCL_B', 'INTF ZIF_B']);
  });

  it('yields statements in object order, independent of the order of the input files', () => {
    const files = [
      { path: 'zcl_b.clas.abap', content: classSource('zcl_b') },
      { path: 'zcl_ab.clas.abap', content: classSource('zcl_ab') },
      { path: 'zcl_a.clas.abap', content: classSource('zcl_a') },
    ];
    const order = (input: typeof files) => [
      ...new Set([...AbapProject.fromFiles(input).statements()].map((s) => s.objectName)),
    ];

    expect(order(files)).toEqual(['ZCL_A', 'ZCL_AB', 'ZCL_B']);
    expect(order([...files].reverse())).toEqual(['ZCL_A', 'ZCL_AB', 'ZCL_B']);
  });

  it('parses with the configured ABAP version, 7.57 by default', () => {
    const files = [
      {
        path: 'zcl_a.clas.abap',
        content: classSource('zcl_a').replace(
          'PUBLIC.\nENDCLASS.\nCLASS zcl_a IMPLEMENTATION.',
          'PUBLIC.\n  PUBLIC SECTION.\n    METHODS run.\nENDCLASS.\nCLASS zcl_a IMPLEMENTATION.\n  METHOD run.\n    DATA(lv_x) = 1.\n  ENDMETHOD.',
        ),
      },
    ];

    expect(AbapProject.fromFiles(files).parserIssues()).toEqual([]);
    expect(
      AbapProject.fromFiles(files, { version: Version.v702 })
        .parserIssues()
        .map((i) => i.getKey()),
    ).toEqual(['check_syntax']);
  });
});

describe('AbapProject on the fixture ZCL_MUTATION_TARGETS', () => {
  let project: AbapProject;
  let statements: AbapStatement[];

  beforeAll(async () => {
    project = await AbapProject.load(FIXTURE_DIR);
    statements = [...project.statements()];
  });

  it('loads the class with its test classes', () => {
    expect(project.objects()).toEqual([
      {
        type: 'CLAS',
        name: 'ZCL_MUTATION_TARGETS',
        files: ['src/zcl_mutation_targets.clas.abap', 'src/zcl_mutation_targets.clas.testclasses.abap'],
      },
    ]);
  });

  it('parses without parser issues', () => {
    expect(project.parserIssues()).toEqual([]);
  });

  it('finds one method implementation per mutator plus the two commit helpers', () => {
    const methods = statements.filter((s) => s.file.endsWith('.clas.abap') && s.type === 'MethodImplementation');
    expect(methods).toHaveLength(173);
  });

  it('reports the exact position of arith_addition and its expression', () => {
    const move = statements.find((s) => s.text === 'rv_result = iv_a + iv_b.');
    expect(move?.range).toEqual({ start: { line: 319, column: 5 }, end: { line: 319, column: 29 } });

    const source = move?.node.findFirstExpression(Expressions.Source);
    expect(source && rangeOf(source)).toEqual({ start: { line: 319, column: 17 }, end: { line: 319, column: 28 } });
  });
});

describe('AbapProject test classes', () => {
  const TESTS = `CLASS ltc_first DEFINITION FINAL FOR TESTING RISK LEVEL HARMLESS DURATION SHORT.
  PRIVATE SECTION.
    METHODS run FOR TESTING.
    METHODS helper.
ENDCLASS.

CLASS ltc_first IMPLEMENTATION.
  METHOD run.
  ENDMETHOD.
    METHOD Helper.
  ENDMETHOD.
ENDCLASS.

CLASS lcl_no_test DEFINITION FINAL.
ENDCLASS.

CLASS lcl_no_test IMPLEMENTATION.
ENDCLASS.

CLASS LTC_Second DEFINITION FINAL FOR TESTING.
  PRIVATE SECTION.
    METHODS check FOR TESTING.
ENDCLASS.
`;

  it('lists test classes with file and the position of each implemented method, names in lower case', () => {
    const project = AbapProject.fromFiles([
      { path: 'src/zcl_sample.clas.abap', content: SAMPLE },
      { path: 'src/zcl_sample.clas.testclasses.abap', content: TESTS },
    ]);
    expect(project.testClasses()).toEqual([
      {
        objectType: 'CLAS',
        objectName: 'ZCL_SAMPLE',
        localClass: 'ltc_first',
        file: 'src/zcl_sample.clas.testclasses.abap',
        methods: { run: { line: 8, column: 10 }, helper: { line: 10, column: 12 } },
      },
      {
        objectType: 'CLAS',
        objectName: 'ZCL_SAMPLE',
        localClass: 'ltc_second',
        file: 'src/zcl_sample.clas.testclasses.abap',
        methods: {},
      },
    ]);
  });

  it('finds the seven FOR TESTING classes of the fixture (six test classes, one test double) in its test include', async () => {
    const project = await AbapProject.load(path.join(FIXTURE_DIR, 'src'));
    const classes = project.testClasses();
    expect(classes.map((c) => c.localClass)).toEqual([
      'ltd_mutation_targets',
      'ltc_operators',
      'ltc_control_flow',
      'ltc_strings',
      'ltc_internal_tables',
      'ltc_open_sql',
      'ltc_side_effects',
    ]);
    expect(new Set(classes.map((c) => c.file))).toEqual(new Set(['zcl_mutation_targets.clas.testclasses.abap']));
    expect(classes.find((c) => c.localClass === 'ltc_operators')?.methods['arith_addition']).toBeDefined();
  });
});
