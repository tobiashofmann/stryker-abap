// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Nodes, Statements } from '@abaplint/core';
import { defineAbapMutator } from '../abap-mutator.js';
import { isDeclaration } from '../declarations.js';
import { tokenRange } from './util.js';

/** Block-opening statement → operator. */
const BLOCKS = [
  [Statements.MethodImplementation, 'MethodBodyRemoval'],
  [Statements.Form, 'FormBodyRemoval'],
  [Statements.FunctionModule, 'FunctionBodyRemoval'],
  [Statements.If, 'IfBodyRemoval'],
  [Statements.ElseIf, 'ElseIfBodyRemoval'],
  [Statements.Else, 'ElseBodyRemoval'],
  [Statements.Loop, 'LoopBodyRemoval'],
  [Statements.Do, 'DoBodyRemoval'],
  [Statements.While, 'WhileBodyRemoval'],
  [Statements.When, 'WhenBodyRemoval'],
  [Statements.WhenOthers, 'WhenOthersBodyRemoval'],
  [Statements.Try, 'TryBodyRemoval'],
  [Statements.Catch, 'CatchBodyRemoval'],
  [Statements.Cleanup, 'CleanupBodyRemoval'],
] as const;

/** Code units: their body is emptied from the first executable statement on, declarations stay. */
const CODE_UNITS = new Set(['MethodBodyRemoval', 'FormBodyRemoval', 'FunctionBodyRemoval']);

export const blockStatement = defineAbapMutator({
  name: 'BlockStatement',
  origin: 'stryker',
  description:
    'Empties the body of a method, form, function module, IF/ELSEIF/ELSE, LOOP, DO, WHILE, WHEN, TRY/CATCH/CLEANUP',
  operators: BLOCKS.map(([, operator]) => operator),
  // An empty WHILE body never changes the condition: the mutant loops until the timeout
  defaultDisabled: ['WhileBodyRemoval'],
  *mutate(node, ctx) {
    if (!(node instanceof Nodes.StatementNode) || node.getColon() !== undefined) {
      return;
    }
    const block = BLOCKS.find(([type]) => node.get() instanceof type);
    const body = ctx.bodyOf(node);
    if (block === undefined || body === undefined) {
      return;
    }
    const operator = block[1];
    let statements = body.statements;
    if (CODE_UNITS.has(operator)) {
      const firstExecutable = statements.findIndex((s) => !isDeclaration(s));
      statements = firstExecutable === -1 ? [] : statements.slice(firstExecutable);
    }
    const first = statements[0];
    const last = statements[statements.length - 1];
    if (first === undefined || last === undefined) {
      return;
    }
    yield { operator, range: tokenRange(first.getFirstToken(), last.getLastToken()), replacement: '', scope: 'block' };
  },
});
