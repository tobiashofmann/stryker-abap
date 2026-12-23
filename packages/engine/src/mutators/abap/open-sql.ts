// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes, Statements } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator, type AbapNode, type MutatorContext } from '../abap-mutator.js';
import { relationalReplacements } from '../stryker/equality-operator.js';
import type { SourceRange } from '../../source.js';
import { inCaseOf, scopeOf, tokenRange } from '../stryker/util.js';
import { keysWithoutOrder } from './internal-tables.js';
import {
  TRUE_CONDITION,
  abapSqlStatement,
  abapStatement,
  declaresInline,
  directTokens,
  integerValue,
  predicateOf,
  withoutPeriod,
  type Emit,
} from './util.js';

/** The inner `Select` expression of a SELECT statement (the statement wraps it). */
function selectOf(statement: Nodes.StatementNode): Nodes.ExpressionNode | undefined {
  return statement.findDirectExpression(Expressions.Select);
}

/** The conditions after `WHERE`, `HAVING` and the `ON` of joins, including nested ones. */
function sqlConditions(statement: Nodes.StatementNode): Nodes.ExpressionNode[] {
  const parents = [
    statement,
    ...[Expressions.Select, Expressions.SQLHaving, Expressions.SQLJoin].flatMap((t) =>
      statement.findAllExpressionsRecursive(t),
    ),
  ];
  const conditions = parents.flatMap((parent) =>
    parent.getChildren().filter((c): c is Nodes.ExpressionNode => c.get() instanceof Expressions.SQLCond),
  );
  return [...new Set(conditions.flatMap((c) => [c, ...c.findAllExpressionsRecursive(Expressions.SQLCond)]))];
}

/** Predicates of a condition that can be negated: keyword → operator name. */
const SQL_PREDICATES: Readonly<Record<string, string>> = {
  BETWEEN: 'BetweenNegation',
  IN: 'InNegation',
  LIKE: 'LikeNegation',
  NULL: 'IsNullNegation',
  INITIAL: 'IsInitialNegation',
};

/** `BETWEEN` ↔ `NOT BETWEEN`, `IN` ↔ `NOT IN`, `LIKE` ↔ `NOT LIKE`, `IS NULL` ↔ `IS NOT NULL`. */
function sqlPredicateNegation(
  compare: Nodes.ExpressionNode,
): { operator: string; range: SourceRange; replacement: string } | undefined {
  // The keyword follows the left side; `IN` is the first token of an expression of its own
  const words = compare
    .getChildren()
    .slice(1)
    .filter((c) => c instanceof Nodes.TokenNode || c.get() instanceof Expressions.SQLIn)
    .map((c) => c.getFirstToken());
  const index = words.findIndex((t) => SQL_PREDICATES[t.getStr().toUpperCase()] !== undefined);
  const keyword = words[index];
  if (keyword === undefined) {
    return undefined;
  }
  const operator = SQL_PREDICATES[keyword.getStr().toUpperCase()]!;
  const not = words[index - 1];
  return not?.getStr().toUpperCase() === 'NOT'
    ? { operator: `Not${operator}`, range: tokenRange(not, keyword), replacement: keyword.getStr() }
    : {
        operator,
        range: tokenRange(keyword),
        replacement: `${inCaseOf(keyword.getStr(), 'NOT')} ${keyword.getStr()}`,
      };
}

const SQL_LOGICAL: Readonly<Record<string, readonly [string, string]>> = {
  AND: ['AndToOr', 'OR'],
  OR: ['OrToAnd', 'AND'],
};

export const abapSqlWhere = defineAbapMutator({
  name: 'AbapSqlWhere',
  origin: 'abap',
  description:
    'Changes the conditions (WHERE, HAVING, ON) of SELECT, UPDATE and DELETE: AND ↔ OR, removes one operand of AND, moves or negates comparison operators, negates BETWEEN, IN, LIKE and IS NULL',
  operators: [
    'AndToOr',
    'OrToAnd',
    'ConditionRemoval',
    ...Object.values(SQL_PREDICATES).flatMap((operator) => [operator, `Not${operator}`]),
    ...new Set(['<', '<=', '>', '>=', '=', '<>'].flatMap((op) => relationalReplacements(op).map((r) => r.operator))),
  ],
  *mutate(node, ctx) {
    const found = abapSqlStatement(node, ctx) ?? abapSqlWriteStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    for (const cond of sqlConditions(statement)) {
      const children = cond.getChildren();
      let firstAnd = true;
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        const swap = child instanceof Nodes.TokenNode ? SQL_LOGICAL[child.concatTokens().toUpperCase()] : undefined;
        if (child === undefined || swap === undefined) {
          continue;
        }
        const token = child.getFirstToken();
        yield emit(swap[0], tokenRange(token), inCaseOf(token.getStr(), swap[1]));
        const before = children[i - 1];
        const after = children[i + 1];
        if (swap[0] !== 'AndToOr' || before === undefined || after === undefined) {
          continue;
        }
        // Each operand of an AND chain is removed once: the first with the AND after it, the others with the AND before
        if (firstAnd) {
          yield emit('ConditionRemoval', tokenRange(before.getFirstToken(), token), '');
          firstAnd = false;
        }
        yield emit('ConditionRemoval', tokenRange(token, after.getLastToken()), '');
      }
      for (const compare of cond.findDirectExpressions(Expressions.SQLCompare)) {
        const op = compare.findDirectExpression(Expressions.SQLCompareOperator);
        if (op === undefined) {
          const negation = sqlPredicateNegation(compare);
          if (negation !== undefined) {
            yield emit(negation.operator, negation.range, negation.replacement);
          }
          continue;
        }
        const text = op.concatTokens().replace(/\s+/g, '');
        for (const { operator, replacement } of relationalReplacements(text)) {
          yield emit(operator, rangeOf(op), replacement);
        }
      }
    }
  },
});

const ORDER: Readonly<Record<string, readonly [string, string]>> = {
  ASCENDING: ['AscendingToDescending', 'DESCENDING'],
  DESCENDING: ['DescendingToAscending', 'ASCENDING'],
};

export const abapSqlResult = defineAbapMutator({
  name: 'AbapSqlResult',
  origin: 'abap',
  description:
    'Changes the result set of SELECT: SINGLE → UP TO 1 ROWS (off by default, equivalent), UP TO n ROWS ± 1, removes DISTINCT, reverses ORDER BY, also where no order is given',
  operators: [
    'SingleToUpToOneRows',
    'UpToRowsDecrement',
    'UpToRowsIncrement',
    'DistinctRemoval',
    'AscendingToDescending',
    'DescendingToAscending',
    'DefaultToDescending',
  ],
  defaultDisabled: ['SingleToUpToOneRows'],
  *mutate(node, ctx) {
    const found = abapSqlStatement(node, ctx);
    const select = found === undefined ? undefined : selectOf(found.statement);
    if (found === undefined || select === undefined) {
      return;
    }
    const { statement, emit } = found;
    const tokens = directTokens(select);
    const single = tokens.find((t) => t.getStr().toUpperCase() === 'SINGLE');
    if (
      single !== undefined &&
      statement.get() instanceof Statements.Select &&
      select.findDirectExpression(Expressions.SQLIntoStructure) !== undefined &&
      select.findDirectExpression(Expressions.SQLUpTo) === undefined &&
      !tokens.some((t) => t.getStr().toUpperCase() === 'FOR') &&
      !declaresInline(statement)
    ) {
      // A loop over at most one row; inline declarations are left out, the mutant branch would declare them again
      const all = statement.getTokens();
      const after = all[all.indexOf(single) + 1];
      const body = withoutPeriod(statement);
      const selectToken = all[0]!;
      if (after !== undefined) {
        const text =
          ctx.textOf({ start: body.start, end: rangeOf(single).start }) +
          ctx.textOf({ start: rangeOf(after).start, end: body.end });
        const upTo = `${inCaseOf(selectToken.getStr(), 'UP TO')} 1 ${inCaseOf(selectToken.getStr(), 'ROWS')}`;
        yield emit(
          'SingleToUpToOneRows',
          rangeOf(statement),
          `${text} ${upTo}. ${inCaseOf(selectToken.getStr(), 'ENDSELECT')}.`,
        );
      }
    }
    for (const upTo of select.findDirectExpressions(Expressions.SQLUpTo)) {
      const integer = upTo.findFirstExpression(Expressions.Integer);
      const value = integerValue(integer);
      if (integer !== undefined && value !== undefined && value > 0n) {
        yield emit('UpToRowsDecrement', rangeOf(integer), String(value - 1n));
        yield emit('UpToRowsIncrement', rangeOf(integer), String(value + 1n));
      }
    }
    const distinct = tokens.find((t) => t.getStr().toUpperCase() === 'DISTINCT');
    if (distinct !== undefined) {
      yield emit('DistinctRemoval', tokenRange(distinct), '');
    }
    for (const orderBy of select.findDirectExpressions(Expressions.SQLOrderBy)) {
      for (const token of orderBy.getTokens()) {
        const swap = ORDER[token.getStr().toUpperCase()];
        if (swap !== undefined) {
          yield emit(swap[0], tokenRange(token), inCaseOf(token.getStr(), swap[1]));
        }
      }
      // Not ORDER BY PRIMARY KEY and dynamic keys
      const children = orderBy.getChildren();
      const keys = children.filter(
        (c): c is Nodes.ExpressionNode =>
          c.get() instanceof Expressions.SQLField || c.get() instanceof Expressions.SQLFieldName,
      );
      for (const key of keysWithoutOrder(children, keys)) {
        const range = rangeOf(key);
        const descending = inCaseOf(orderBy.getFirstToken().getStr(), 'DESCENDING');
        yield emit('DefaultToDescending', range, `${ctx.textOf(range)} ${descending}`);
      }
    }
  },
});

const WRITES = [
  [Statements.InsertDatabase, 'InsertRemoval'],
  [Statements.UpdateDatabase, 'UpdateRemoval'],
  [Statements.ModifyDatabase, 'ModifyRemoval'],
  [Statements.DeleteDatabase, 'DeleteRemoval'],
] as const;

/** `INSERT`, `UPDATE`, `MODIFY` and `DELETE` on a database table, see {@link abapSqlStatement}. */
function abapSqlWriteStatement(
  node: AbapNode,
  ctx: MutatorContext,
): { statement: Nodes.StatementNode; emit: Emit } | undefined {
  if (!(node instanceof Nodes.StatementNode) || !WRITES.some(([t]) => node.get() instanceof t)) {
    return undefined;
  }
  const scope = scopeOf(node, ctx);
  return { statement: node, emit: (operator, range, replacement) => ({ operator, range, replacement, scope }) };
}

export const abapSqlWrite = defineAbapMutator({
  name: 'AbapSqlWrite',
  origin: 'abap',
  description: 'Removes INSERT, UPDATE, MODIFY and DELETE on database tables',
  operators: WRITES.map(([, operator]) => operator),
  *mutate(node, ctx) {
    const found = abapSqlWriteStatement(node, ctx);
    const operator = WRITES.find(([t]) => found?.statement.get() instanceof t)?.[1];
    if (found !== undefined && operator !== undefined) {
      yield found.emit(operator, rangeOf(found.statement), '');
    }
  },
});

const AGGREGATES: Readonly<Record<string, readonly [string, string]>> = {
  SUM: ['SumToCount', 'COUNT'],
  COUNT: ['CountToSum', 'SUM'],
  MIN: ['MinToMax', 'MAX'],
  MAX: ['MaxToMin', 'MIN'],
};

export const abapSqlAggregate = defineAbapMutator({
  name: 'AbapSqlAggregate',
  origin: 'abap',
  description: 'Swaps aggregate functions in SELECT: SUM ↔ COUNT, MIN ↔ MAX (COUNT(*) is left alone)',
  operators: ['SumToCount', 'CountToSum', 'MinToMax', 'MaxToMin'],
  *mutate(node, ctx) {
    const found = abapSqlStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const aggregation of found.statement.findAllExpressionsRecursive(Expressions.SQLAggregation)) {
      const tokens = aggregation.getTokens();
      const [name] = tokens;
      const swap = name === undefined ? undefined : AGGREGATES[name.getStr().toUpperCase()];
      if (
        name === undefined ||
        swap === undefined ||
        tokens.some((t) => t.getStr() === '*' || t.getStr().endsWith('(*)'))
      ) {
        continue;
      }
      yield found.emit(swap[0], tokenRange(name), inCaseOf(name.getStr(), swap[1]));
    }
  },
});

export const abapSqlJoin = defineAbapMutator({
  name: 'AbapSqlJoin',
  origin: 'abap',
  description: 'Swaps join types in SELECT: INNER JOIN ↔ LEFT OUTER JOIN',
  operators: ['InnerToLeftOuter', 'LeftOuterToInner'],
  *mutate(node, ctx) {
    const found = abapSqlStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const join of found.statement.findAllExpressionsRecursive(Expressions.SQLJoin)) {
      const tokens = directTokens(join);
      const words = tokens.map((t) => t.getStr().toUpperCase());
      const joinIndex = words.indexOf('JOIN');
      const first = tokens[0];
      const joinToken = tokens[joinIndex];
      if (first === undefined || joinToken === undefined) {
        continue;
      }
      const kind = words.slice(0, joinIndex).join(' ');
      const range = tokenRange(first, joinToken);
      if (kind === 'INNER' || kind === '') {
        yield found.emit('InnerToLeftOuter', range, inCaseOf(joinToken.getStr(), 'LEFT OUTER JOIN'));
      } else if (kind === 'LEFT OUTER' || kind === 'LEFT') {
        yield found.emit('LeftOuterToInner', range, inCaseOf(joinToken.getStr(), 'INNER JOIN'));
      }
    }
  },
});

export const abapForAllEntries = defineAbapMutator({
  name: 'AbapForAllEntries',
  origin: 'abap',
  description:
    'Removes the empty check before SELECT … FOR ALL ENTRIES IN itab: IF itab IS NOT INITIAL becomes always true',
  operators: ['EmptyCheckRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined || !(found.statement.get() instanceof Statements.If)) {
      return;
    }
    const cond = found.statement.findDirectExpression(Expressions.Cond);
    const [compare, ...more] = cond?.getChildren() ?? [];
    if (cond === undefined || more.length > 0 || !(compare instanceof Nodes.ExpressionNode)) {
      return;
    }
    const predicate = predicateOf(compare);
    const table = compare.findDirectExpression(Expressions.Source)?.concatTokens().replace(/\s+/g, '').toUpperCase();
    if (predicate?.keyword !== 'INITIAL' || !predicate.negated || table === undefined) {
      return;
    }
    const selects = (ctx.bodyOf(found.statement)?.statements ?? []).filter(
      (s) => s.get() instanceof Statements.Select || s.get() instanceof Statements.SelectLoop,
    );
    const guarded = selects.some((s) => {
      const match = /\bFOR ALL ENTRIES IN @?([^\s]+)/i.exec(s.concatTokens());
      return match?.[1]?.toUpperCase() === table;
    });
    if (guarded) {
      // Same text as ConditionalExpression.IfConditionToTrue
      yield found.emit('EmptyCheckRemoval', rangeOf(cond), TRUE_CONDITION);
    }
  },
});
