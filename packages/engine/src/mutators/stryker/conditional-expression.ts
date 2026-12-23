// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Statements, type Nodes } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator, type AbapMutation } from '../abap-mutator.js';
import { FALSE_CONDITION, TRUE_CONDITION, isToken, mutableStatement, scopeOf, tokenRange } from './util.js';

/** Statements with a condition right after the keyword → operator prefix. */
const CONDITION_STATEMENTS = [
  [Statements.If, 'IfCondition'],
  [Statements.ElseIf, 'ElseIfCondition'],
  [Statements.While, 'WhileCondition'],
  [Statements.Check, 'CheckCondition'],
] as const;

function* toTrueAndFalse(
  prefix: string,
  cond: Nodes.ExpressionNode,
  scope: AbapMutation['scope'],
): Generator<AbapMutation> {
  const range = rangeOf(cond);
  yield { operator: `${prefix}ToTrue`, range, replacement: TRUE_CONDITION, scope };
  yield { operator: `${prefix}ToFalse`, range, replacement: FALSE_CONDITION, scope };
}

export const conditionalExpression = defineAbapMutator({
  name: 'ConditionalExpression',
  origin: 'stryker',
  description:
    'Replaces conditions of IF, ELSEIF, WHILE, CHECK, COND #( WHEN … ) and LOOP … WHERE by true and by false',
  operators: [
    'IfConditionToTrue',
    'IfConditionToFalse',
    'ElseIfConditionToTrue',
    'ElseIfConditionToFalse',
    'WhileConditionToTrue',
    'WhileConditionToFalse',
    'CheckConditionToTrue',
    'CheckConditionToFalse',
    'WhenConditionToTrue',
    'WhenConditionToFalse',
    'LoopWhereConditionToTrue',
    'LoopWhereConditionToFalse',
  ],
  // A WHILE condition that is always true loops until the timeout
  defaultDisabled: ['WhileConditionToTrue'],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    const scope = scopeOf(statement, ctx);
    const kind = statement.get();
    const entry = CONDITION_STATEMENTS.find(([type]) => kind instanceof type);
    const cond = statement.findDirectExpression(Expressions.Cond);
    if (entry !== undefined && cond !== undefined) {
      yield* toTrueAndFalse(entry[1], cond, scope);
    }
    // COND #( WHEN c THEN … )
    for (const body of statement.findAllExpressionsRecursive(Expressions.CondBody)) {
      for (const when of body.findDirectExpressions(Expressions.Cond)) {
        yield* toTrueAndFalse('WhenCondition', when, scope);
      }
    }
    // LOOP AT … WHERE c: the left operands must be table components, so "true" drops the clause and "false"
    // tests the first component for being initial and not initial at once
    if (kind instanceof Statements.Loop) {
      const where = statement.getChildren().find((c) => isToken(c, 'WHERE'));
      const componentCond = statement.findDirectExpression(Expressions.ComponentCond);
      const component = componentCond?.findFirstExpression(Expressions.ComponentChainSimple);
      if (where !== undefined && componentCond !== undefined && component !== undefined) {
        const name = ctx.textOf(rangeOf(component));
        yield {
          operator: 'LoopWhereConditionToTrue',
          range: tokenRange(where.getFirstToken(), componentCond.getLastToken()),
          replacement: '',
          scope,
        };
        yield {
          operator: 'LoopWhereConditionToFalse',
          range: rangeOf(componentCond),
          replacement: `${name} IS INITIAL AND ${name} IS NOT INITIAL`,
          scope,
        };
      }
    }
  },
});
