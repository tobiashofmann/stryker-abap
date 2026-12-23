// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Nodes, Statements } from '@abaplint/core';
import { defineAbapMutator } from '../abap-mutator.js';
import { inCaseOf, isToken, mutableStatement, scopeOf, tokenRange } from './util.js';

/** Calculation assignment `x op= y`: operator character → [operator name, replacement character]. */
const COMPOUND: Readonly<Record<string, readonly [string, string]>> = {
  '+': ['AdditionAssignmentNegation', '-'],
  '-': ['SubtractionAssignmentNegation', '+'],
  '*': ['MultiplicationAssignmentNegation', '/'],
  '/': ['DivisionAssignmentNegation', '*'],
};

export const assignmentOperator = defineAbapMutator({
  name: 'AssignmentOperator',
  origin: 'stryker',
  description: 'Swaps calculation assignments: += ↔ -=, *= ↔ /=, ADD ↔ SUBTRACT, MULTIPLY ↔ DIVIDE',
  operators: [
    'AdditionAssignmentNegation',
    'SubtractionAssignmentNegation',
    'MultiplicationAssignmentNegation',
    'DivisionAssignmentNegation',
    'AddToSubtract',
    'SubtractToAdd',
    'MultiplyToDivide',
    'DivideToMultiply',
  ],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    const scope = scopeOf(statement, ctx);
    const kind = statement.get();
    const tokens = statement.getChildren();
    if (kind instanceof Statements.Move) {
      // `x += y`: abaplint splits `+=` and `-=` into two tokens, `*=` and `/=` are one token
      for (let i = 0; i < tokens.length; i++) {
        const op = tokens[i];
        if (!(op instanceof Nodes.TokenNode)) {
          continue;
        }
        const text = op.getFirstToken().getStr();
        const next = tokens[i + 1];
        const split = COMPOUND[text] !== undefined && isToken(next, '=') ? next : undefined;
        const compound = text.length === 2 && text.endsWith('=') ? COMPOUND[text[0] ?? ''] : split && COMPOUND[text];
        if (compound !== undefined) {
          yield {
            operator: compound[0],
            range: tokenRange(op.getFirstToken(), (split ?? op).getFirstToken()),
            replacement: `${compound[1]}=`,
            scope,
          };
        }
      }
    } else if (kind instanceof Statements.Add || kind instanceof Statements.Subtract) {
      // `ADD y TO x` ↔ `SUBTRACT y FROM x`: both keywords change, the operand stays as written
      const isAdd = kind instanceof Statements.Add;
      const first = statement.getFirstToken();
      const second = statement.findDirectTokenByText(isAdd ? 'TO' : 'FROM');
      if (second !== undefined) {
        const between = ctx.textOf({ start: tokenRange(first).end, end: tokenRange(second).start });
        yield {
          operator: isAdd ? 'AddToSubtract' : 'SubtractToAdd',
          range: tokenRange(first, second),
          replacement:
            inCaseOf(first.getStr(), isAdd ? 'SUBTRACT' : 'ADD') +
            between +
            inCaseOf(second.getStr(), isAdd ? 'FROM' : 'TO'),
          scope,
        };
      }
    } else if (kind instanceof Statements.Multiply || kind instanceof Statements.Divide) {
      const first = statement.getFirstToken();
      const isMultiply = kind instanceof Statements.Multiply;
      yield {
        operator: isMultiply ? 'MultiplyToDivide' : 'DivideToMultiply',
        range: tokenRange(first),
        replacement: inCaseOf(first.getStr(), isMultiply ? 'DIVIDE' : 'MULTIPLY'),
        scope,
      };
    }
  },
});
