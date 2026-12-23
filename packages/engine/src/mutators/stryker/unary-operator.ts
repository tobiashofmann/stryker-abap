// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes } from '@abaplint/core';
import { defineAbapMutator } from '../abap-mutator.js';
import { isToken, mutableStatement, scopeOf, tokenRange } from './util.js';

export const unaryOperator = defineAbapMutator({
  name: 'UnaryOperator',
  origin: 'stryker',
  description: 'Removes a unary minus: - a → a (negative number literals are AbapNumericLiteral)',
  operators: ['MinusRemoval'],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    for (const source of statement.findAllExpressionsRecursive(Expressions.Source)) {
      const [first] = source.getChildren();
      // A unary minus is the first token of a source; in `-1` the sign belongs to the number literal
      if (first instanceof Nodes.TokenNode && isToken(first, '-')) {
        yield {
          operator: 'MinusRemoval',
          range: tokenRange(first.getFirstToken()),
          replacement: '',
          scope: scopeOf(statement, ctx),
        };
      }
    }
  },
});
