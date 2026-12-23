// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { AbapProject, findMutations, selectChanged, type LineChange } from '@abap/stryker-engine';

const cls = (name: string) => `CLASS ${name} DEFINITION PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS a RETURNING VALUE(rv) TYPE i.
    CLASS-METHODS b RETURNING VALUE(rv) TYPE i.
ENDCLASS.
CLASS ${name} IMPLEMENTATION.
  METHOD a.
    rv = 1 + 1.
    rv = rv * 2.
  ENDMETHOD.

  METHOD b.
    rv = 2 - 1.
  ENDMETHOD.
ENDCLASS.
`;
const TESTS = `CLASS ltc DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS t FOR TESTING.
ENDCLASS.
CLASS ltc IMPLEMENTATION.
  METHOD t.
  ENDMETHOD.
ENDCLASS.
`;

// Built inside the tests: engine code that runs while the file loads makes its mutants "static" for Stryker (slow)
const build = () => {
  const project = AbapProject.fromFiles([
    { path: 'src/zcl_x.clas.abap', content: cls('zcl_x') },
    { path: 'src/zcl_x.clas.testclasses.abap', content: TESTS },
    { path: 'src/zcl_y.clas.abap', content: cls('zcl_y') },
    {
      path: 'src/zrep.prog.abap',
      content: `REPORT zrep.\n${TESTS}FORM f.\n  DATA i TYPE i.\n  i = 1 + 1.\nENDFORM.\n`,
    },
  ]);
  return { project, mutations: findMutations(project) };
};
const units = (changes: Record<string, LineChange[]>) => {
  const { project, mutations } = build();
  return [...new Set(selectChanged(project, mutations, new Map(Object.entries(changes))).map((m) => m.codeUnit))];
};

describe('selectChanged', () => {
  it('takes the whole method of a changed line and no other', () => {
    expect(units({ 'src/zcl_x.clas.abap': [{ first: 9, last: 9 }] })).toEqual(['ZCL_X=>A']);
    const { project, mutations } = build();
    const all = mutations.filter((m) => m.codeUnit === 'ZCL_X=>A');
    const picked = selectChanged(project, mutations, new Map([['src/zcl_x.clas.abap', [{ first: 9, last: 9 }]]]));
    expect(picked).toEqual(all);
  });

  it('takes both methods of a change across them, but not a method whose ENDMETHOD alone is new', () => {
    expect(units({ 'src/zcl_x.clas.abap': [{ first: 9, last: 12 }] })).toEqual(['ZCL_X=>A', 'ZCL_X=>B']);
    expect(units({ 'src/zcl_x.clas.abap': [{ first: 10, last: 13 }] })).toEqual(['ZCL_X=>B']);
  });

  it('notices removed lines inside a method, not between methods', () => {
    expect(units({ 'src/zcl_x.clas.abap': [{ first: 8, last: 9, removed: true }] })).toEqual(['ZCL_X=>A']);
    expect(units({ 'src/zcl_x.clas.abap': [{ first: 10, last: 11, removed: true }] })).toEqual([]);
  });

  it('takes nothing for a changed declaration', () => {
    expect(units({ 'src/zcl_x.clas.abap': [{ first: 1, last: 5 }] })).toEqual([]);
  });

  it('takes the whole object when its tests changed, also when the include is gone', () => {
    expect(units({ 'src/zcl_x.clas.testclasses.abap': [{ first: 3, last: 3 }] })).toEqual(['ZCL_X=>A', 'ZCL_X=>B']);
    expect(units({ 'src/zcl_y.clas.testclasses.abap': [{ first: 0, last: 1, removed: true }] })).toEqual([
      'ZCL_Y=>A',
      'ZCL_Y=>B',
    ]);
  });

  it('takes the forms of a program when a test method in the same file changed', () => {
    expect(units({ 'src/zrep.prog.abap': [{ first: 7, last: 7 }] })).toEqual(['FORM F']);
    expect(units({ 'src/zrep.prog.abap': [{ first: 1, last: 1 }] })).toEqual([]);
  });
});
