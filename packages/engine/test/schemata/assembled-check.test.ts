// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  AbapProject,
  MutatorFilter,
  findMutations,
  generateSchemata,
  loadAbapGitFiles,
  type FoundMutation,
  type SchemataResult,
} from '@abap/stryker-engine';

/** The check of the assembled files must find exactly what the check of every single variant finds. */

const ABAP_LIB_DIR = fileURLToPath(new URL('../../../abap-lib/abap', import.meta.url));

let switchClass: { path: string; content: string }[];

beforeAll(async () => {
  switchClass = [...(await loadAbapGitFiles(ABAP_LIB_DIR))];
});

/** Compares both checks and returns the result and the number of variants the default checked one by one. */
function compare(project: AbapProject, mutations: readonly FoundMutation[]) {
  const { checkedVariants, ...fast } = generateSchemata(project, mutations);
  const { checkedVariants: all, ...oracle } = generateSchemata(project, mutations, { checkVariants: true });
  expect(fast).toEqual(oracle);
  return { result: fast as Omit<SchemataResult, 'checkedVariants'>, checkedVariants, all };
}

const source = (name: string, body: string) => ({
  path: `${name}.clas.abap`,
  content: `CLASS ${name} DEFINITION PUBLIC.
  PUBLIC SECTION.
    METHODS run IMPORTING iv_a TYPE i RETURNING VALUE(rv) TYPE i.
ENDCLASS.
CLASS ${name} IMPLEMENTATION.
  METHOD run.
${body}
  ENDMETHOD.
ENDCLASS.
`,
});

/** One arithmetic mutant per `iv_a + <n>`; `replace` gives the replacement of the operator by position. */
function sums(names: readonly string[], count: number, replace: (i: number) => string | undefined) {
  const body = Array.from({ length: count }, (_, i) => `    rv = iv_a + ${i + 1}.`).join('\n');
  const project = AbapProject.fromFiles([...names.map((n) => source(n, body)), ...switchClass]);
  const mutations = findMutations(project, { filter: new MutatorFilter({ include: ['ArithmeticOperator'] }) });
  expect(mutations).toHaveLength(names.length * count);
  return {
    project,
    mutations: mutations.map((m, i) => {
      const replacement = replace(i);
      return replacement === undefined ? m : { ...m, mutatorName: 'MyRule', replacement };
    }),
  };
}

describe('check of the assembled files', () => {
  it('assigns parser errors in one round, also in several classes', () => {
    const { project, mutations } = sums(['zcl_a', 'zcl_b'], 40, (i) => (i % 5 === 1 ? ') (' : undefined));
    const { result, checkedVariants } = compare(project, mutations);
    expect(result.compileErrors).toHaveLength(16);
    expect(checkedVariants).toBe(0);
  });

  it('assigns many syntax errors of one class without checking all its variants', () => {
    const { project, mutations } = sums(['zcl_a'], 40, (i) => (i % 2 === 1 ? '+ zz_unknown +' : undefined));
    const { result, checkedVariants } = compare(project, mutations);
    expect(result.compileErrors).toHaveLength(20);
    expect(checkedVariants).toBe(0);
  });

  it('checks the variants of one class one by one, but not those of another', () => {
    const { project, mutations } = sums(['zcl_a', 'zcl_b'], 5, (i) =>
      i === 1 ? '+ 1. DATA(lv_new) = 1. rv = 1 +' : i === 7 ? '+ zz_unknown +' : undefined,
    );
    const { result, checkedVariants } = compare(project, mutations);
    expect(result.compileErrors).toHaveLength(1);
    expect(checkedVariants).toBe(5);
  });

  it('does not stop on a mutant that breaks the code outside of its own switch point', () => {
    const { project, mutations } = sums(['zcl_a'], 10, (i) =>
      i === 2 ? '+ 1. ENDIF. ENDIF. rv = 1 +' : i === 6 ? '+ 1. IF iv_a = 1. rv = 1 +' : undefined,
    );
    const { result, checkedVariants } = compare(project, mutations);
    expect(result.compileErrors).toHaveLength(2);
    expect(checkedVariants).toBe(10);
  });

  it('does not let a mutant use a variable that only another mutant declares', () => {
    const { project, mutations } = sums(['zcl_a'], 6, (i) =>
      i === 1 ? '+ 1. DATA(lv_new) = 1. rv = 1 +' : i === 3 ? '+ lv_new +' : undefined,
    );
    const { result } = compare(project, mutations);
    expect(result.compileErrors.map((e) => e.replacement)).toEqual(['+ lv_new +']);
  });

  it('handles two mutants that declare the same variable', () => {
    const { project, mutations } = sums(['zcl_a'], 6, (i) =>
      i === 1 || i === 3 ? '+ 1. DATA(lv_new) = 1. rv = 1 +' : undefined,
    );
    const { result } = compare(project, mutations);
    expect(result.compileErrors).toHaveLength(1);
  });

  it('checks nested units and chained declarations like single variants', () => {
    const body = `    DATA: lv_a TYPE i, lv_b TYPE i.
    IF iv_a < 2.
      DATA: lv_c TYPE i, lv_d TYPE i.
      lv_c = iv_a + 1.
      CASE lv_c.
        WHEN 1. lv_d = lv_c * 2.
        WHEN OTHERS. DATA(lv_e) = lv_c - 3.
      ENDCASE.
      rv = lv_a + lv_b + lv_c + lv_d + lv_e.
    ENDIF.`;
    const project = AbapProject.fromFiles([source('zcl_a', body), ...switchClass]);
    const mutations = findMutations(project, { filter: MutatorFilter.everything() });
    compare(project, mutations);
    compare(
      project,
      mutations.map((m, i) => (i % 8 === 3 ? { ...m, replacement: 'zz_unknown' } : m)),
    );
  });
});
