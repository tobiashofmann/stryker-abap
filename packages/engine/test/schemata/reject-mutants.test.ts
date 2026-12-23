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
  rejectMutants,
  variantAt,
  type AbapSourceFile,
} from '@abap/stryker-engine';

/** Taking out mutants after the build, for errors that only the transpiler finds. */

const FILE = 'zcl_t.clas.abap';
let switchClass: readonly AbapSourceFile[];
beforeAll(async () => {
  switchClass = await loadAbapGitFiles(fileURLToPath(new URL('../../../abap-lib/abap', import.meta.url)));
});

const projectOf = (body: string) =>
  AbapProject.fromFiles([
    {
      path: FILE,
      content: `CLASS zcl_t DEFINITION PUBLIC.
  PUBLIC SECTION.
    METHODS run IMPORTING iv TYPE i RETURNING VALUE(rv) TYPE i.
ENDCLASS.
CLASS zcl_t IMPLEMENTATION.
  METHOD run.
${body}
  ENDMETHOD.
ENDCLASS.
`,
    },
    ...switchClass,
  ]);

function build(body: string) {
  const project = projectOf(body);
  const filter = new MutatorFilter({ include: ['ArithmeticOperator', 'BlockStatement.IfBodyRemoval'] });
  return generateSchemata(project, findMutations(project, { filter }));
}
const linesOf = (result: ReturnType<typeof build>) => result.files.find((f) => f.path === FILE)!.content.split('\n');

describe('variantAt', () => {
  it('finds the mutant of each variant line and none for original code or the frame of a switch point', () => {
    const result = build('    IF iv > 0.\n      rv = iv + 1.\n    ENDIF.\n    rv = rv * 2.');
    const found = linesOf(result).flatMap((line, i) => {
      const mutant = variantAt(result, FILE, i + 1);
      return mutant === undefined ? [] : [`${mutant.operator}: ${line.trim()}`];
    });
    expect(found).toEqual(['AdditionNegation: rv = iv - 1.', 'MultiplicationNegation: rv = rv / 2.']);
    expect(variantAt(result, 'zcl_other.clas.abap', 1)).toBeUndefined();
  });
});

describe('rejectMutants', () => {
  it('takes the mutant out of the code and lists it as compile error', () => {
    const before = build('    rv = iv + 1.\n    rv = rv * 2.');
    const [first, second] = before.mutants;
    const after = rejectMutants(
      before,
      new Map([
        [first!.id, 'not in 7.02'],
        ['unknown', 'x'],
      ]),
    );
    expect(after.mutants).toEqual([second]);
    expect(after.compileErrors).toEqual([{ ...first, reason: 'not in 7.02' }]);
    expect(linesOf(after).join('\n')).not.toContain(first!.id);
    expect(linesOf(after).join('\n')).toContain(second!.id);
    expect(after.checkedVariants).toBe(before.checkedVariants);
  });

  it('works on results of generateSchemata only', () => {
    const result = build('    rv = iv + 1.');
    expect(() => rejectMutants({ ...result }, new Map())).toThrow('Not a result of generateSchemata');
  });
});

describe('JavaScript of open-abap in ABAP', () => {
  it.each(["WRITE '@KERNEL rv.set(1);'.", 'write `@kernel rv.set(1);`.'])('%s: only the whole body', (js) => {
    const operators = (body: string) => findMutations(projectOf(body)).map((m) => m.operator);
    expect(operators(`    rv = iv + 1.\n    ${js}`)).toEqual(['MethodBodyRemoval']);
    expect(operators("    rv = iv + 1.\n    WRITE 'x'.")).toContain('AdditionNegation');
  });
});
