// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes, Statements } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator } from '../abap-mutator.js';
import { isToken } from '../stryker/util.js';
import { abapStatement } from './util.js';

const CALLS = [
  [Statements.Call, 'MethodCallRemoval'],
  [Statements.CallFunction, 'FunctionCallRemoval'],
  [Statements.Perform, 'PerformRemoval'],
  [Statements.RaiseEvent, 'RaiseEventRemoval'],
] as const;

export const abapCall = defineAbapMutator({
  name: 'AbapCall',
  origin: 'abap',
  description:
    'Removes calls that stand alone: obj->method( ), CALL METHOD, CALL FUNCTION, PERFORM and RAISE EVENT (not super->constructor( ))',
  operators: CALLS.map(([, operator]) => operator),
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    const operator = CALLS.find(([t]) => found?.statement.get() instanceof t)?.[1];
    if (found === undefined || operator === undefined) {
      return;
    }
    // A constructor must call the one of its superclass. A variable the call declares (IMPORTING e = DATA(x)) is no
    // problem: the original branch comes first and declares it, without the call it keeps its initial value
    if (!/^(?:CALL METHOD )?super->constructor\b/i.test(found.statement.concatTokens())) {
      yield found.emit(operator, rangeOf(found.statement), '');
    }
  },
});

const CLEARS = [
  [Statements.Clear, 'ClearRemoval'],
  [Statements.Refresh, 'RefreshRemoval'],
  [Statements.Free, 'FreeRemoval'],
] as const;

export const abapClear = defineAbapMutator({
  name: 'AbapClear',
  origin: 'abap',
  description: 'Removes CLEAR, REFRESH and FREE',
  operators: CLEARS.map(([, operator]) => operator),
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    const operator = CLEARS.find(([t]) => found?.statement.get() instanceof t)?.[1];
    if (found !== undefined && operator !== undefined) {
      yield found.emit(operator, rangeOf(found.statement), '');
    }
  },
});

export const abapAssignment = defineAbapMutator({
  name: 'AbapAssignment',
  origin: 'abap',
  description: 'Removes MOVE-CORRESPONDING, and assignments of a plain variable or field: a = b, MOVE a TO b',
  operators: ['MoveCorrespondingRemoval', 'AssignmentRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    if (statement.get() instanceof Statements.MoveCorresponding) {
      yield emit('MoveCorrespondingRemoval', rangeOf(statement), '');
    } else if (statement.get() instanceof Statements.Move && isPlainAssignment(statement)) {
      yield emit('AssignmentRemoval', rangeOf(statement), '');
    }
  },
});

/**
 * `a = b` or `MOVE a TO b`, where both sides are a variable or component. Literals, calculations and calls on the right
 * have mutants of their own.
 */
function isPlainAssignment(statement: Nodes.StatementNode): boolean {
  const children = statement.getChildren();
  const targets = statement.findDirectExpressions(Expressions.Target);
  const source = statement.findDirectExpression(Expressions.Source);
  const [chain, ...more] = source?.getChildren() ?? [];
  return (
    targets.length === 1 &&
    targets[0]?.findFirstExpression(Expressions.InlineData) === undefined &&
    // Not `a += b` and not the casts `?=` and `?TO`
    (isToken(children[1], '=') || (isToken(children[0], 'MOVE') && isToken(children[2], 'TO'))) &&
    more.length === 0 &&
    chain?.get() instanceof Expressions.FieldChain &&
    !/^(?:abap_true|abap_false)$/i.test(chain.concatTokens())
  );
}
