// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Statements } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator } from '../abap-mutator.js';
import {
  builtinCalls,
  callArgument,
  callName,
  inCaseOf,
  isToken,
  mutableStatement,
  scopeOf,
  tokenRange,
} from './util.js';

/** Built-in functions swapped for their counterpart: name → [operator, replacement name]. */
const SWAPS: Readonly<Record<string, readonly [string, string]>> = {
  TO_UPPER: ['ToUpperToLower', 'to_lower'],
  TO_LOWER: ['ToLowerToUpper', 'to_upper'],
  NMIN: ['NminToNmax', 'nmax'],
  NMAX: ['NmaxToNmin', 'nmin'],
};

/** Built-in functions replaced by their `val` argument: name → operator. */
const REMOVALS: Readonly<Record<string, string>> = {
  SUBSTRING: 'SubstringRemoval',
  REVERSE: 'ReverseRemoval',
};

export const methodExpression = defineAbapMutator({
  name: 'MethodExpression',
  origin: 'stryker',
  description:
    'Swaps to_upper ↔ to_lower and nmin ↔ nmax, removes substring( ), reverse( ), FILTER, SORT and DELETE ADJACENT DUPLICATES',
  operators: [
    'ToUpperToLower',
    'ToLowerToUpper',
    'NminToNmax',
    'NmaxToNmin',
    'SubstringRemoval',
    'ReverseRemoval',
    'FilterRemoval',
    'SortRemoval',
    'DeleteAdjacentDuplicatesRemoval',
  ],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    const scope = scopeOf(statement, ctx);
    const kind = statement.get();
    if (kind instanceof Statements.Sort) {
      yield { operator: 'SortRemoval', range: rangeOf(statement), replacement: '', scope };
    } else if (kind instanceof Statements.DeleteInternal && isToken(statement.getChildren()[1], 'ADJACENT')) {
      yield { operator: 'DeleteAdjacentDuplicatesRemoval', range: rangeOf(statement), replacement: '', scope };
    }
    for (const call of builtinCalls(statement)) {
      const name = callName(call);
      const nameToken = call.findDirectExpression(Expressions.MethodName)?.getFirstToken();
      const swap = SWAPS[name];
      if (swap !== undefined && nameToken !== undefined) {
        yield {
          operator: swap[0],
          range: tokenRange(nameToken),
          replacement: inCaseOf(nameToken.getStr(), swap[1]),
          scope,
        };
      }
      const removal = REMOVALS[name];
      const argument = callArgument(call, 'val');
      if (removal !== undefined && argument !== undefined) {
        yield { operator: removal, range: rangeOf(call), replacement: ctx.textOf(rangeOf(argument)), scope };
      }
    }
    // FILTER #( itab WHERE … ) → itab
    for (const source of statement.findAllExpressionsRecursive(Expressions.Source)) {
      const children = source.getChildren();
      const body = source.findDirectExpression(Expressions.FilterBody);
      const table = body?.findDirectExpression(Expressions.Source);
      const close = children.find((c, i) => i > 0 && children[i - 1] === body && isToken(c, ')'));
      if (isToken(children[0], 'FILTER') && table !== undefined && close !== undefined) {
        yield {
          operator: 'FilterRemoval',
          range: tokenRange(source.getFirstToken(), close.getFirstToken()),
          replacement: ctx.textOf(rangeOf(table)),
          scope,
        };
      }
    }
  },
});
