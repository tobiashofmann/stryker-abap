// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Instrumenter } from '@stryker-mutator/instrumenter';
import type { Logger } from '@stryker-mutator/api/logging';
import { describe, expect, it } from 'vitest';
import { postprocess } from '@abap/stryker-pipeline';
import { AbapMarkersIgnorer, IGNORE_REASON, switchIdOf, strykerPlugins } from '@abap/stryker-plugin';

const JS_MUTATORS_EXCEPT_BOOLEAN = [
  'ArithmeticOperator',
  'ArrayDeclaration',
  'ArrowFunction',
  'AssignmentOperator',
  'BlockStatement',
  'CallExpression',
  'ConditionalExpression',
  'EqualityOperator',
  'LogicalOperator',
  'MethodExpression',
  'ObjectLiteral',
  'OptionalChaining',
  'Regex',
  'StringLiteral',
  'UnaryOperator',
  'UpdateOperator',
];

const logger = new Proxy(
  {},
  { get: (_, name) => (name === 'isDebugEnabled' || name === 'isTraceEnabled' ? () => false : () => undefined) },
) as Logger;

/** Transpiled form of two switch points plus other literals, as the transpiler writes it. */
const switchCall = (id: string) =>
  `abap.compare.eq((await abap.Classes['ZCL_STRYKER_ABAP'].original({iv_id: abap.CharacterFactory.get(12, '${id}'), rv_original: 1})), abap.builtin.abap_true)`;
const TRANSPILED = `export class zcl_t {
  async m() {
    let flag = true;
    if (!flag) { return false; }
    if (${switchCall('aaaaaaaaaaaa')}) {
      rv.set(abap.operators.add(iv_a, 1));
    } else {
      if (${switchCall('bbbbbbbbbbbb')}) {
        rv.set(abap.operators.minus(iv_a, 1));
      } else {
        rv.set(abap.operators.multiply(iv_a, 1));
      }
    }
    return flag === false;
  }
}
`;

describe('abap-markers', () => {
  it('reads the mutant id of a switch literal only', () => {
    expect(switchIdOf({ type: 'BooleanLiteral', trailingComments: [{ value: 'stryker-abap:0123456789ab' }] })).toBe(
      '0123456789ab',
    );
    expect(switchIdOf({ type: 'BooleanLiteral', leadingComments: [{ value: ' stryker-abap:x ' }] })).toBe('x');
    expect(switchIdOf({ type: 'BooleanLiteral', trailingComments: [{ value: 'stryker-abap:' }] })).toBeUndefined();
    expect(switchIdOf({ type: 'BooleanLiteral', trailingComments: [{ value: 'other' }] })).toBeUndefined();
    expect(switchIdOf({ type: 'BooleanLiteral' })).toBeUndefined();
    expect(switchIdOf({ type: 'StringLiteral', trailingComments: [{ value: 'stryker-abap:x' }] })).toBeUndefined();
  });

  it('ignores every node except switch literals', () => {
    const ignorer = new AbapMarkersIgnorer();
    const at = (node: object) => ignorer.shouldIgnore({ node });
    expect(at({ type: 'BooleanLiteral', trailingComments: [{ value: 'stryker-abap:x' }] })).toBeUndefined();
    expect(at({ type: 'BooleanLiteral' })).toBe(IGNORE_REASON);
    expect(at({ type: 'UnaryExpression', operator: '!' })).toBe(IGNORE_REASON);
    expect(at({ type: 'UnaryExpression', operator: '-' })).toBeUndefined();
    expect(at({ type: 'Identifier' })).toBeUndefined();
  });

  it('leaves Stryker exactly one mutant per switch point: true → false', async () => {
    const { code, switchPoints } = postprocess(TRANSPILED);
    const result = await new Instrumenter(logger).instrument(
      [{ name: 'zcl_t.clas.mjs', content: code, mutate: true }],
      {
        plugins: null,
        ignorers: [new AbapMarkersIgnorer()],
        excludedMutations: JS_MUTATORS_EXCEPT_BOOLEAN,
      },
    );
    const placed = result.mutants.filter((m) => m.status === undefined);
    // Stryker counts lines from 0, Babel and mapping.json from 1; columns count from 0 on both sides
    expect(
      placed.map((m) => [m.mutatorName, m.replacement, m.location.start.line + 1, m.location.start.column]),
    ).toEqual(switchPoints.map((p) => ['BooleanLiteral', 'false', p.line, p.column]));
    // The other literals (`true`, `false`, `!flag`) are ignored by abap-markers
    expect(result.mutants.filter((m) => m.statusReason === IGNORE_REASON).length).toBeGreaterThanOrEqual(3);
  });

  it('declares the Ignore plugin abap-markers, the TestRunner abap-unit and the abap-* reporters', () => {
    expect(strykerPlugins.map((p) => [p.kind, p.name])).toEqual([
      ['Ignore', 'abap-markers'],
      ['TestRunner', 'abap-unit'],
      ['Reporter', 'abap-json'],
      ['Reporter', 'abap-html'],
      ['Reporter', 'abap-clear-text'],
      ['Reporter', 'abap-dashboard'],
    ]);
  });
});
