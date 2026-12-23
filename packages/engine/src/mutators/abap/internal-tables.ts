// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes, Statements } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator } from '../abap-mutator.js';
import { callName, inCaseOf, isToken, tokenRange } from '../stryker/util.js';
import {
  abapStatement,
  callsToZero,
  declaresInline,
  directTokens,
  integerSource,
  keywordCaseOf,
  withoutPeriod,
} from './util.js';

const SORT_ORDER: Readonly<Record<string, readonly [string, string]>> = {
  ASCENDING: ['AscendingToDescending', 'DESCENDING'],
  DESCENDING: ['DescendingToAscending', 'ASCENDING'],
};

function isSortOrder(node: unknown): boolean {
  return isToken(node, 'ASCENDING') || isToken(node, 'DESCENDING');
}

/** The sort keys that no `ASCENDING`/`DESCENDING` follows, up to the next key. */
export function keysWithoutOrder(
  children: readonly unknown[],
  keys: readonly Nodes.ExpressionNode[],
): Nodes.ExpressionNode[] {
  return keys.filter((key, i) => {
    const next = keys[i + 1];
    return !children
      .slice(children.indexOf(key), next === undefined ? undefined : children.indexOf(next))
      .some(isSortOrder);
  });
}

export const abapItabSort = defineAbapMutator({
  name: 'AbapItabSort',
  origin: 'abap',
  description: 'Reverses the sort order of SORT: ASCENDING ↔ DESCENDING, also where no order is given',
  operators: ['AscendingToDescending', 'DescendingToAscending', 'DefaultToDescending'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined || !(found.statement.get() instanceof Statements.Sort)) {
      return;
    }
    for (const token of found.statement.getTokens()) {
      const swap = SORT_ORDER[token.getStr().toUpperCase()];
      if (swap !== undefined) {
        yield found.emit(swap[0], tokenRange(token), inCaseOf(token.getStr(), swap[1]));
      }
    }
    const children = found.statement.getChildren();
    const by = children.findIndex((c) => isToken(c, 'BY'));
    if (children.slice(0, by === -1 ? undefined : by).some(isSortOrder)) {
      return; // Applies to all components without an order of their own
    }
    const keys =
      by === -1
        ? children.filter((c) => c.get() instanceof Expressions.Target)
        : children.slice(by).filter((c) => c.get() instanceof Expressions.ComponentChain);
    const keyword = keywordCaseOf(found.statement);
    for (const key of keysWithoutOrder(children, keys as Nodes.ExpressionNode[])) {
      const range = rangeOf(key);
      yield found.emit('DefaultToDescending', range, `${ctx.textOf(range)} ${keyword('DESCENDING')}`);
    }
  },
});

/** Text of the table a table expression reads from: everything in the chain before `[`. */
function tableOf(
  chain: Nodes.ExpressionNode,
  expression: Nodes.ExpressionNode,
  textOf: (r: ReturnType<typeof rangeOf>) => string,
): string | undefined {
  const tokens = chain.getTokens();
  const index = tokens.indexOf(expression.getFirstToken());
  const first = tokens[0];
  const last = tokens[index - 1];
  return index < 1 || first === undefined || last === undefined ? undefined : textOf(tokenRange(first, last));
}

const normalize = (text: string) => text.replace(/\s+/g, '').toUpperCase();

export const abapItabRead = defineAbapMutator({
  name: 'AbapItabRead',
  origin: 'abap',
  description:
    'Changes table reads: removes BINARY SEARCH (off by default, equivalent), itab[ 1 ] ↔ itab[ lines( itab ) ], line_exists( ) ↔ NOT line_exists( ), lines( ) → 0',
  operators: [
    'BinarySearchRemoval',
    'FirstToLastLine',
    'LastToFirstLine',
    'LineExistsNegation',
    'NotLineExistsNegation',
    'LinesToZero',
  ],
  defaultDisabled: ['BinarySearchRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    if (statement.get() instanceof Statements.ReadTable) {
      const tokens = directTokens(statement);
      const binary = tokens.findIndex((t) => t.getStr().toUpperCase() === 'BINARY');
      const search = tokens[binary + 1];
      if (binary !== -1 && search?.getStr().toUpperCase() === 'SEARCH') {
        yield emit('BinarySearchRemoval', tokenRange(tokens[binary]!, search), '');
      }
    }
    const lastLine = new Set<Nodes.ExpressionNode>();
    for (const chain of statement.findAllExpressionsRecursive(Expressions.FieldChain)) {
      for (const expression of chain.findDirectExpressions(Expressions.TableExpression)) {
        const children = expression.getChildren();
        const index = children[1];
        if (
          children.length !== 3 ||
          !(index instanceof Nodes.ExpressionNode) ||
          !(index.get() instanceof Expressions.Source)
        ) {
          continue;
        }
        const table = tableOf(chain, expression, (r) => ctx.textOf(r));
        if (table === undefined) {
          continue;
        }
        if (integerSource(index) === 1n) {
          yield emit('FirstToLastLine', rangeOf(index), `${inCaseOf(table, 'lines')}( ${table} )`);
        }
        const call = index
          .findDirectExpression(Expressions.MethodCallChain)
          ?.findDirectExpression(Expressions.MethodCall);
        const argument = call
          ?.findDirectExpression(Expressions.MethodCallParam)
          ?.findDirectExpression(Expressions.Source);
        if (
          index.getChildren().length === 1 &&
          call !== undefined &&
          callName(call) === 'LINES' &&
          argument !== undefined &&
          normalize(argument.concatTokens()) === normalize(table)
        ) {
          lastLine.add(call);
          yield emit('LastToFirstLine', rangeOf(index), '1');
        }
      }
    }
    for (const call of callsToZero(statement, 'LINES').filter((c) => !lastLine.has(c))) {
      yield emit('LinesToZero', rangeOf(call), '0');
    }
    const keyword = keywordCaseOf(statement);
    for (const compare of statement.findAllExpressionsRecursive(Expressions.Compare)) {
      const children = compare.getChildren();
      const not = isToken(children[0], 'NOT') ? children[0] : undefined;
      const chain = children[not === undefined ? 0 : 1];
      const call =
        chain instanceof Nodes.ExpressionNode && chain.get() instanceof Expressions.MethodCallChain
          ? chain.findDirectExpression(Expressions.MethodCall)
          : undefined;
      if (call === undefined || callName(call) !== 'LINE_EXISTS' || children.length !== (not === undefined ? 1 : 2)) {
        continue;
      }
      if (not !== undefined) {
        // Same text as BooleanLiteral.NotRemoval
        yield emit('NotLineExistsNegation', tokenRange(not.getFirstToken()), '');
      } else {
        const range = rangeOf(chain as Nodes.ExpressionNode);
        yield emit('LineExistsNegation', range, `${keyword('NOT')} ${ctx.textOf(range)}`);
      }
    }
  },
});

/** The children of a statement as `[token text in upper case | expression class name]`, for shape checks. */
function shapeOf(statement: Nodes.StatementNode): string {
  return statement
    .getChildren()
    .map((c) => (c instanceof Nodes.TokenNode ? c.getFirstToken().getStr().toUpperCase() : c.get().constructor.name))
    .join(' ');
}

export const abapItabModify = defineAbapMutator({
  name: 'AbapItabModify',
  origin: 'abap',
  description:
    'Changes table updates: APPEND ↔ INSERT … INDEX 1, COLLECT → APPEND, removes COLLECT, APPEND, INSERT, MODIFY, DELETE and DELETE ADJACENT DUPLICATES',
  operators: [
    'AppendToInsertFirst',
    'AppendRemoval',
    'InsertFirstToAppend',
    'InsertRemoval',
    'CollectToAppend',
    'CollectRemoval',
    'ModifyRemoval',
    'DeleteRemoval',
    'DeleteAdjacentDuplicatesRemoval',
  ],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    const kind = statement.get();
    const children = statement.getChildren();
    const text = (i: number) => ctx.textOf(rangeOf(children[i] as Nodes.ExpressionNode));
    const kw = (i: number, keyword: string) => inCaseOf(children[i]!.getFirstToken().getStr(), keyword);
    const shape = shapeOf(statement);
    const removable = !declaresInline(statement);
    if (kind instanceof Statements.Append) {
      if (shape === 'APPEND SimpleSource4 TO Target .') {
        yield emit(
          'AppendToInsertFirst',
          withoutPeriod(statement),
          `${kw(0, 'INSERT')} ${text(1)} ${kw(2, 'INTO')} ${text(3)} ${kw(0, 'INDEX')} 1`,
        );
      }
      if (removable) {
        yield emit('AppendRemoval', rangeOf(statement), '');
      }
    } else if (kind instanceof Statements.InsertInternal) {
      const index = children[5];
      if (
        shape === 'INSERT SimpleSource4 INTO Target INDEX Source .' &&
        index instanceof Nodes.ExpressionNode &&
        integerSource(index) === 1n
      ) {
        yield emit(
          'InsertFirstToAppend',
          withoutPeriod(statement),
          `${kw(0, 'APPEND')} ${text(1)} ${kw(2, 'TO')} ${text(3)}`,
        );
      }
      if (removable) {
        yield emit('InsertRemoval', rangeOf(statement), '');
      }
    } else if (kind instanceof Statements.Collect) {
      if (/^COLLECT \w+ INTO Target \.$/.test(shape)) {
        yield emit(
          'CollectToAppend',
          withoutPeriod(statement),
          `${kw(0, 'APPEND')} ${text(1)} ${kw(2, 'TO')} ${text(3)}`,
        );
      }
      if (removable) {
        yield emit('CollectRemoval', rangeOf(statement), '');
      }
    } else if (kind instanceof Statements.ModifyInternal && removable) {
      yield emit('ModifyRemoval', rangeOf(statement), '');
    } else if (kind instanceof Statements.DeleteInternal && removable) {
      // DELETE ADJACENT DUPLICATES: same text as MethodExpression.DeleteAdjacentDuplicatesRemoval
      const adjacent = isToken(children[1], 'ADJACENT');
      yield emit(adjacent ? 'DeleteAdjacentDuplicatesRemoval' : 'DeleteRemoval', rangeOf(statement), '');
    }
  },
});

export const abapTableExpression = defineAbapMutator({
  name: 'AbapTableExpression',
  origin: 'abap',
  description:
    'Removes OPTIONAL / DEFAULT of VALUE #( itab[ … ] … ): the table expression then raises CX_SY_ITAB_LINE_NOT_FOUND',
  operators: ['OptionalRemoval', 'DefaultRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const source of found.statement.findAllExpressionsRecursive(Expressions.Source)) {
      const [value] = source.getChildren();
      const body = source.findDirectExpression(Expressions.ValueBody);
      if (!isToken(value, 'VALUE') || body === undefined || source.getLastToken().getStr() !== ')') {
        continue;
      }
      const [line, keyword] = body.getChildren();
      const isLine =
        line instanceof Nodes.ExpressionNode &&
        line.get() instanceof Expressions.Source &&
        line.findFirstExpression(Expressions.TableExpression) !== undefined;
      const operator = isToken(keyword, 'OPTIONAL')
        ? 'OptionalRemoval'
        : isToken(keyword, 'DEFAULT')
          ? 'DefaultRemoval'
          : undefined;
      if (isLine && operator !== undefined) {
        yield found.emit(
          operator,
          tokenRange(source.getFirstToken(), source.getLastToken()),
          ctx.textOf(rangeOf(line)),
        );
      }
    }
  },
});

export const abapConstructor = defineAbapMutator({
  name: 'AbapConstructor',
  origin: 'abap',
  description:
    'Changes constructor expressions: removes BASE in VALUE #( ), MAPPING and EXCEPT in CORRESPONDING #( ), REDUCE sum → count',
  operators: ['BaseRemoval', 'MappingRemoval', 'ExceptRemoval', 'ReduceSumToCount'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    for (const base of statement.findAllExpressionsRecursive(Expressions.ValueBase)) {
      yield emit('BaseRemoval', rangeOf(base), '');
    }
    for (const mapping of statement.findAllExpressionsRecursive(Expressions.CorrespondingBodyMapping)) {
      yield emit('MappingRemoval', rangeOf(mapping), '');
    }
    for (const body of statement.findAllExpressionsRecursive(Expressions.CorrespondingBody)) {
      const children = body.getChildren();
      const except = children.findIndex((c) => isToken(c, 'EXCEPT'));
      let last = except;
      while (children[last + 1]?.get() instanceof Expressions.Field || isToken(children[last + 1], '*')) {
        last++;
      }
      if (except !== -1 && last > except) {
        yield emit('ExceptRemoval', tokenRange(children[except]!.getFirstToken(), children[last]!.getLastToken()), '');
      }
    }
    // NEXT s = s + x: adds 1 instead of x, the sum becomes a count
    for (const next of statement.findAllExpressionsRecursive(Expressions.ReduceNext)) {
      const children = next.getChildren();
      for (let i = 0; i + 2 < children.length; i++) {
        const [target, equals, source] = [children[i], children[i + 1], children[i + 2]];
        if (
          !(target instanceof Nodes.ExpressionNode) ||
          !(target.get() instanceof Expressions.SimpleTarget) ||
          !isToken(equals, '=') ||
          !(source instanceof Nodes.ExpressionNode)
        ) {
          continue;
        }
        const [left, op, right] = source.getChildren();
        if (
          left instanceof Nodes.ExpressionNode &&
          normalize(left.concatTokens()) === normalize(target.concatTokens()) &&
          op instanceof Nodes.ExpressionNode &&
          op.concatTokens() === '+' &&
          right instanceof Nodes.ExpressionNode &&
          source.getChildren().length === 3 &&
          integerSource(right) !== 1n
        ) {
          yield emit('ReduceSumToCount', rangeOf(right), '1');
        }
      }
    }
  },
});
