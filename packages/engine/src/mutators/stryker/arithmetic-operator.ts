// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions } from '@abaplint/core';
import { defineAbapMutator } from '../abap-mutator.js';
import { inCaseOf, mutableStatement, scopeOf, tokenRange } from './util.js';

/** Operator → [operator name, replacement]. `DIV` and `**` belong to `AbapIntegerArithmetic`. */
const REPLACEMENTS: Readonly<Record<string, readonly [string, string]>> = {
  '+': ['AdditionNegation', '-'],
  '-': ['SubtractionNegation', '+'],
  '*': ['MultiplicationNegation', '/'],
  '/': ['DivisionNegation', '*'],
  MOD: ['RemainderToMultiplication', '*'],
};

export const arithmeticOperator = defineAbapMutator({
  name: 'ArithmeticOperator',
  origin: 'stryker',
  description: 'Swaps arithmetic operators: + ↔ -, * ↔ /, MOD → *',
  operators: [
    'AdditionNegation',
    'SubtractionNegation',
    'MultiplicationNegation',
    'DivisionNegation',
    'RemainderToMultiplication',
  ],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    for (const op of statement.findAllExpressionsRecursive(Expressions.ArithOperator)) {
      const token = op.getFirstToken();
      const replacement = REPLACEMENTS[token.getStr().toUpperCase()];
      if (replacement !== undefined) {
        yield {
          operator: replacement[0],
          range: tokenRange(token),
          replacement: inCaseOf(token.getStr(), replacement[1]),
          scope: scopeOf(statement, ctx),
        };
      }
    }
  },
});
