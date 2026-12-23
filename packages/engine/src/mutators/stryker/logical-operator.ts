// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes } from '@abaplint/core';
import { defineAbapMutator } from '../abap-mutator.js';
import { inCaseOf, isToken, mutableStatement, scopeOf, tokenRange } from './util.js';

export const logicalOperator = defineAbapMutator({
  name: 'LogicalOperator',
  origin: 'stryker',
  description: 'Swaps AND ↔ OR in logical expressions (EQUIV is AbapEquiv, Open SQL is AbapSqlWhere)',
  operators: ['AndNegation', 'OrNegation'],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    const scope = scopeOf(statement, ctx);
    const conditions = [
      ...statement.findAllExpressionsRecursive(Expressions.Cond),
      ...statement.findAllExpressionsRecursive(Expressions.ComponentCond),
    ];
    for (const cond of conditions) {
      for (const child of cond.getChildren()) {
        if (!(child instanceof Nodes.TokenNode)) {
          continue;
        }
        const token = child.getFirstToken();
        if (isToken(child, 'AND')) {
          yield {
            operator: 'AndNegation',
            range: tokenRange(token),
            replacement: inCaseOf(token.getStr(), 'OR'),
            scope,
          };
        } else if (isToken(child, 'OR')) {
          yield {
            operator: 'OrNegation',
            range: tokenRange(token),
            replacement: inCaseOf(token.getStr(), 'AND'),
            scope,
          };
        }
      }
    }
  },
});
