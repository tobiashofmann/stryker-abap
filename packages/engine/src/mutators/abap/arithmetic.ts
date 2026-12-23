// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator } from '../abap-mutator.js';
import { builtinCalls, callArgument, callName, inCaseOf } from '../stryker/util.js';
import { abapStatement, integerValue } from './util.js';

/** Integer operators: DIV → MOD / `/`, MOD → DIV, `**` → `*`, and the bit operators of byte fields. */
const INTEGER_OPERATORS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  DIV: [
    ['DivToMod', 'MOD'],
    ['DivToDivision', '/'],
  ],
  MOD: [['ModToDiv', 'DIV']],
  '**': [['PowerToMultiplication', '*']],
  'BIT-AND': [['BitAndToBitOr', 'BIT-OR']],
  'BIT-OR': [['BitOrToBitAnd', 'BIT-AND']],
  'BIT-XOR': [['BitXorToBitAnd', 'BIT-AND']],
};

export const abapIntegerArithmetic = defineAbapMutator({
  name: 'AbapIntegerArithmetic',
  origin: 'abap',
  description: 'Replaces integer arithmetic: DIV → MOD / `/`, MOD → DIV, ** → *, BIT-AND ↔ BIT-OR, BIT-XOR → BIT-AND',
  operators: [
    'DivToMod',
    'DivToDivision',
    'ModToDiv',
    'PowerToMultiplication',
    'BitAndToBitOr',
    'BitOrToBitAnd',
    'BitXorToBitAnd',
  ],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const op of found.statement.findAllExpressionsRecursive(Expressions.ArithOperator)) {
      const text = op.concatTokens().replace(/\s+/g, '');
      for (const [operator, replacement] of INTEGER_OPERATORS[text.toUpperCase()] ?? []) {
        yield found.emit(
          operator,
          rangeOf(op),
          /^[A-Z-]{2,}$/.test(replacement) ? inCaseOf(text, replacement) : replacement,
        );
      }
    }
  },
});

/** Rounding functions swapped by name. */
const ROUNDING_SWAPS: Readonly<Record<string, readonly [string, string]>> = {
  CEIL: ['CeilToFloor', 'floor'],
  FLOOR: ['FloorToCeil', 'ceil'],
};

/** Rounding modes of `round( … mode = cl_abap_math=>… )` and the mode that rounds the other way. */
const ROUNDING_MODES: Readonly<Record<string, string>> = {
  ROUND_HALF_UP: 'round_half_down',
  ROUND_HALF_DOWN: 'round_half_up',
  ROUND_HALF_EVEN: 'round_half_up',
  ROUND_UP: 'round_down',
  ROUND_DOWN: 'round_up',
  ROUND_CEILING: 'round_floor',
  ROUND_FLOOR: 'round_ceiling',
};

export const abapRounding = defineAbapMutator({
  name: 'AbapRounding',
  origin: 'abap',
  description:
    'Swaps rounding functions: ceil ↔ floor, round( ) → trunc( ), changes the rounding mode of round( ), removes abs( )',
  operators: ['CeilToFloor', 'FloorToCeil', 'RoundToTrunc', 'RoundingModeChange', 'AbsRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const call of builtinCalls(found.statement)) {
      const name = callName(call);
      const nameToken = call.findDirectExpression(Expressions.MethodName)?.getFirstToken();
      const swap = ROUNDING_SWAPS[name];
      if (swap !== undefined && nameToken !== undefined) {
        yield found.emit(swap[0], rangeOf(nameToken), inCaseOf(nameToken.getStr(), swap[1]));
      }
      const magnitude = name === 'ABS' ? callArgument(call, 'val') : undefined;
      if (magnitude !== undefined) {
        yield found.emit('AbsRemoval', rangeOf(call), `( ${ctx.textOf(rangeOf(magnitude))} )`);
      }
      if (name !== 'ROUND' || nameToken === undefined) {
        continue;
      }
      const value = callArgument(call, 'val');
      if (value !== undefined) {
        const trunc = inCaseOf(nameToken.getStr(), 'trunc');
        yield found.emit('RoundToTrunc', rangeOf(call), `${trunc}( ${ctx.textOf(rangeOf(value))} )`);
      }
      const mode = callArgument(call, 'mode');
      const modeText = mode === undefined ? undefined : ctx.textOf(rangeOf(mode));
      const match = modeText === undefined ? null : /^(cl_abap_math\s*=>\s*)(\w+)$/i.exec(modeText);
      const other = match === null ? undefined : ROUNDING_MODES[match[2]!.toUpperCase()];
      if (mode !== undefined && match !== null && other !== undefined) {
        yield found.emit('RoundingModeChange', rangeOf(mode), match[1]! + inCaseOf(match[2]!, other));
      }
    }
  },
});

export const abapNumericLiteral = defineAbapMutator({
  name: 'AbapNumericLiteral',
  origin: 'abap',
  description: 'Changes integer literals: 0 → 1, n → n - 1 / n + 1',
  operators: ['ZeroToOne', 'NumberDecrement', 'NumberIncrement'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const constant of found.statement.findAllExpressionsRecursive(Expressions.Constant)) {
      const integer = constant.findDirectExpression(Expressions.Integer);
      const value = integerValue(integer);
      if (integer === undefined || value === undefined || constant.getChildren().length !== 1) {
        continue;
      }
      const range = rangeOf(integer);
      if (value === 0n) {
        yield found.emit('ZeroToOne', range, '1');
      } else {
        yield found.emit('NumberDecrement', range, String(value - 1n));
        yield found.emit('NumberIncrement', range, String(value + 1n));
      }
    }
  },
});
