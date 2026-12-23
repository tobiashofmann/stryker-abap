// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { postprocess } from '@abap/stryker-pipeline';

/** The transpiled switch condition, as @abaplint/transpiler-cli 2.15.6 writes it. */
const condition = (id: string, cls = 'ZCL_STRYKER_ABAP', method = 'original') =>
  `abap.compare.eq((await abap.Classes['${cls}'].${method}({iv_id: abap.CharacterFactory.get(12, '${id}'), rv_original: 1})), abap.builtin.abap_true)`;

describe('postprocess', () => {
  it('registers the global data of function groups and programs, without moving lines', () => {
    const code = [
      '{',
      'let gv_n = new abap.types.Integer({qualifiedName: "I"});',
      'const c = 1;',
      'async function f() {',
      '  let lv_local = new abap.types.Integer({qualifiedName: "I"});',
      `  if (${condition('abcd43781943')}) { gv_n.set(1); }`,
      '}',
      '}',
    ];
    const result = postprocess(code.join('\n'));
    const lines = result.code.split('\n');
    expect(lines[1]).toBe(`${code[1]!} (abap.strykerGlobals ??= []).push(gv_n);`);
    expect(result.code.match(/strykerGlobals/g)).toHaveLength(1);
    expect(result.switchPoints).toEqual([{ id: 'abcd43781943', line: 6, column: 6 }]);
    expect(lines[5]!.slice(6)).toMatch(/^true /);
  });

  it('replaces each switch condition with a marked true literal and keeps every other byte', () => {
    const code = [
      'async function m() {',
      `  if (${condition('abcd43781943')}) {`,
      `    if (${condition('a94dfcc1f847')}) {`,
      '      x = 1;',
      '    } else {',
      '      x = 2;',
      '    }',
      '  }',
      '}',
    ].join('\n');
    const result = postprocess(code);
    expect(result.code).toBe(
      [
        'async function m() {',
        '  if (true /*stryker-abap:abcd43781943*/) {',
        '    if (true /*stryker-abap:a94dfcc1f847*/) {',
        '      x = 1;',
        '    } else {',
        '      x = 2;',
        '    }',
        '  }',
        '}',
      ].join('\n'),
    );
    expect(result.switchPoints).toEqual([
      { id: 'abcd43781943', line: 2, column: 6 },
      { id: 'a94dfcc1f847', line: 3, column: 8 },
    ]);
  });

  it('leaves other conditions alone', () => {
    const code = [
      `if (${condition('a', 'ZCL_OTHER')}) {}`,
      `if (${condition('b', 'ZCL_STRYKER_ABAP', 'other')}) {}`,
      'if (abap.compare.eq(x, abap.builtin.abap_true)) {}',
      `while (${condition('c')}) {}`,
    ].join('\n');
    expect(postprocess(code)).toEqual({ code, switchPoints: [] });
  });

  it('is deterministic and idempotent', () => {
    const code = `if (${condition('abc')}) {}`;
    const once = postprocess(code);
    expect(postprocess(code)).toEqual(once);
    expect(postprocess(once.code)).toEqual({ code: once.code, switchPoints: [] });
  });
});
