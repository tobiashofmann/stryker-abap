// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes } from '@abaplint/core';
import { defineAbapMutator } from '../abap-mutator.js';
import { inCaseOf, isToken, mutableStatement, namingTokens, scopeOf, tokenRange } from './util.js';

const CONSTANTS: Readonly<Record<string, readonly [string, string]>> = {
  ABAP_TRUE: ['TrueNegation', 'abap_false'],
  ABAP_FALSE: ['FalseNegation', 'abap_true'],
};

const CHAR_LITERALS: Readonly<Record<string, readonly [string, string]>> = {
  "'X'": ['CharTrueNegation', "' '"],
  "' '": ['CharFalseNegation', "'X'"],
};

/** Expressions whose leading `NOT` negates a whole comparison or parenthesized condition. */
const NEGATABLE = [
  Expressions.Compare,
  Expressions.CondSub,
  Expressions.ComponentCompare,
  Expressions.ComponentCondSub,
];

export const booleanLiteral = defineAbapMutator({
  name: 'BooleanLiteral',
  origin: 'stryker',
  description: "Negates boolean values: abap_true ↔ abap_false, 'X' ↔ ' ', removes a leading NOT",
  operators: ['TrueNegation', 'FalseNegation', 'CharTrueNegation', 'CharFalseNegation', 'NotRemoval'],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    const scope = scopeOf(statement, ctx);
    // abap_true / abap_false used as a value (never as a target)
    for (const source of statement.findAllExpressionsRecursive(Expressions.Source)) {
      const chain = source.findDirectExpression(Expressions.FieldChain);
      if (source.getChildren().length !== 1 || chain === undefined || chain.getChildren().length !== 1) {
        continue;
      }
      const token = chain.getFirstToken();
      const constant = CONSTANTS[token.getStr().toUpperCase()];
      if (constant !== undefined) {
        yield {
          operator: constant[0],
          range: tokenRange(token),
          replacement: inCaseOf(token.getStr(), constant[1]),
          scope,
        };
      }
    }
    const naming = namingTokens(statement);
    for (const text of statement.findAllExpressionsRecursive(Expressions.ConstantString)) {
      const token = text.getFirstToken();
      const literal = text.getChildren().length === 1 ? CHAR_LITERALS[token.getStr()] : undefined;
      if (literal !== undefined && !naming.has(token)) {
        yield { operator: literal[0], range: tokenRange(token), replacement: literal[1], scope };
      }
    }
    for (const type of NEGATABLE) {
      for (const expression of statement.findAllExpressionsRecursive(type)) {
        const [first] = expression.getChildren();
        if (first instanceof Nodes.TokenNode && isToken(first, 'NOT')) {
          yield { operator: 'NotRemoval', range: tokenRange(first.getFirstToken()), replacement: '', scope };
        }
      }
    }
  },
});
