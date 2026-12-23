// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions } from '@abaplint/core';
import { defineAbapMutator } from '../abap-mutator.js';
import { inCaseOf, mutableStatement, scopeOf, tokenRange } from './util.js';

type Replacements = readonly (readonly [string, string])[];

const LESS: Replacements = [
  ['LessThanBoundary', '<='],
  ['LessThanNegation', '>='],
];
const LESS_EQUAL: Replacements = [
  ['LessThanEqualBoundary', '<'],
  ['LessThanEqualNegation', '>'],
];
const GREATER: Replacements = [
  ['GreaterThanBoundary', '>='],
  ['GreaterThanNegation', '<='],
];
const GREATER_EQUAL: Replacements = [
  ['GreaterThanEqualBoundary', '>'],
  ['GreaterThanEqualNegation', '<'],
];
const EQUAL: Replacements = [['EqualityNegation', '<>']];
const NOT_EQUAL: Replacements = [['InequalityNegation', '=']];

/** Keyword form of each symbolic operator (`LT` for `<`, …). */
const KEYWORD: Readonly<Record<string, string>> = {
  '<': 'LT',
  '<=': 'LE',
  '>': 'GT',
  '>=': 'GE',
  '=': 'EQ',
  '<>': 'NE',
};

/** Relational operators only; CO, CA, CS, CP, BETWEEN, IN, IS … are ABAP specific groups. */
const OPERATORS: Readonly<Record<string, Replacements>> = {
  '<': LESS,
  '<=': LESS_EQUAL,
  '=<': LESS_EQUAL,
  '>': GREATER,
  '>=': GREATER_EQUAL,
  '=>': GREATER_EQUAL,
  '=': EQUAL,
  '<>': NOT_EQUAL,
  '><': NOT_EQUAL,
};
const KEYWORD_OPERATORS: Readonly<Record<string, Replacements>> = {
  LT: LESS,
  LE: LESS_EQUAL,
  GT: GREATER,
  GE: GREATER_EQUAL,
  EQ: EQUAL,
  NE: NOT_EQUAL,
};

/**
 * The replacements of a relational operator (`<`, `LE`, `=`, …) as EqualityOperator makes them: operator name and
 * replacement text in the case style of the original. Empty for other operators (CO, CP, …).
 */
export function relationalReplacements(text: string): { operator: string; replacement: string }[] {
  const keyword = KEYWORD_OPERATORS[text.toUpperCase()];
  const replacements = keyword ?? OPERATORS[text] ?? [];
  return replacements.map(([operator, symbol]) => ({
    operator,
    replacement: keyword === undefined ? symbol : inCaseOf(text, KEYWORD[symbol] ?? symbol),
  }));
}

export const equalityOperator = defineAbapMutator({
  name: 'EqualityOperator',
  origin: 'stryker',
  description: 'Moves relational operators to the boundary or negates them: < ↔ <= / >=, = ↔ <>, LT ↔ LE / GE, …',
  operators: [
    'LessThanBoundary',
    'LessThanNegation',
    'LessThanEqualBoundary',
    'LessThanEqualNegation',
    'GreaterThanBoundary',
    'GreaterThanNegation',
    'GreaterThanEqualBoundary',
    'GreaterThanEqualNegation',
    'EqualityNegation',
    'InequalityNegation',
  ],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    const scope = scopeOf(statement, ctx);
    for (const op of statement.findAllExpressionsRecursive(Expressions.CompareOperator)) {
      const tokens = op.getTokens();
      const first = tokens[0];
      const last = tokens[tokens.length - 1];
      if (first === undefined || last === undefined) {
        continue;
      }
      const text = tokens.map((t) => t.getStr()).join('');
      for (const { operator, replacement } of relationalReplacements(text)) {
        yield { operator, range: tokenRange(first, last), replacement, scope };
      }
    }
  },
});
