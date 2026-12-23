// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes, Statements, Structures } from '@abaplint/core';
import { isCodeStatement, rangeOf } from '../../parser/abap-project.js';
import type { SourceRange } from '../../source.js';
import { defineAbapMutator } from '../abap-mutator.js';
import { inCaseOf, isToken, tokenRange } from '../stryker/util.js';
import { TRUE_CONDITION, abapStatement, integerSource, type Emit } from './util.js';

/** `<source> - 1` and `<source> + 1`, unless the source is an integer literal (AbapNumericLiteral changes those). */
function* boundaries(
  source: Nodes.ExpressionNode | undefined,
  textOf: (range: SourceRange) => string,
  name: string,
): Generator<readonly [string, SourceRange, string]> {
  if (source === undefined || integerSource(source) !== undefined) {
    return;
  }
  const range = rangeOf(source);
  const text = textOf(range);
  yield [`${name}Decrement`, range, `${text} - 1`];
  yield [`${name}Increment`, range, `${text} + 1`];
}

/** The source right after the keyword among the direct children of the statement. */
function sourceAfter(statement: Nodes.StatementNode, keyword: string): Nodes.ExpressionNode | undefined {
  const children = statement.getChildren();
  const index = children.findIndex((c) => isToken(c, keyword));
  const next = index === -1 ? undefined : children[index + 1];
  return next instanceof Nodes.ExpressionNode && next.get() instanceof Expressions.Source ? next : undefined;
}

export const abapLoopBoundary = defineAbapMutator({
  name: 'AbapLoopBoundary',
  origin: 'abap',
  description: 'Moves loop boundaries: DO n TIMES → n ± 1, LOOP … FROM x TO y → ± 1, removes LOOP … WHERE',
  operators: [
    'DoTimesDecrement',
    'DoTimesIncrement',
    'FromDecrement',
    'FromIncrement',
    'ToDecrement',
    'ToIncrement',
    'WhereRemoval',
  ],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    const kind = statement.get();
    if (kind instanceof Statements.Do) {
      for (const [operator, range, replacement] of boundaries(
        sourceAfter(statement, 'DO'),
        (r) => ctx.textOf(r),
        'DoTimes',
      )) {
        yield emit(operator, range, replacement);
      }
    }
    if (!(kind instanceof Statements.Loop)) {
      return;
    }
    for (const [keyword, name] of [
      ['FROM', 'From'],
      ['TO', 'To'],
    ] as const) {
      for (const [operator, range, replacement] of boundaries(
        sourceAfter(statement, keyword),
        (r) => ctx.textOf(r),
        name,
      )) {
        yield emit(operator, range, replacement);
      }
    }
    // Same text as ConditionalExpression.LoopWhereConditionToTrue
    const where = statement.getChildren().find((c) => isToken(c, 'WHERE'));
    const componentCond = statement.findDirectExpression(Expressions.ComponentCond);
    if (where !== undefined && componentCond !== undefined) {
      yield emit('WhereRemoval', tokenRange(where.getFirstToken(), componentCond.getLastToken()), '');
    }
  },
});

/** Structures that EXIT and CONTINUE leave or continue. */
const LOOPS = [Structures.Loop, Structures.Do, Structures.While, Structures.Select, Structures.LoopAtScreen];

export const abapFlowControl = defineAbapMutator({
  name: 'AbapFlowControl',
  origin: 'abap',
  description: 'Changes the control flow: EXIT ↔ CONTINUE in loops, removes CHECK and RETURN',
  operators: ['ExitToContinue', 'ContinueToExit', 'CheckRemoval', 'ReturnRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    const kind = statement.get();
    const [first] = statement.getTokens();
    const plain = statement.getTokens().length === 2 && first !== undefined;
    if (kind instanceof Statements.Exit && plain && inLoop(ctx.enclosing(statement))) {
      yield emit('ExitToContinue', tokenRange(first), inCaseOf(first.getStr(), 'CONTINUE'));
    } else if (kind instanceof Statements.Continue && plain) {
      yield emit('ContinueToExit', tokenRange(first), inCaseOf(first.getStr(), 'EXIT'));
    } else if (kind instanceof Statements.Check) {
      // Same text as ConditionalExpression.CheckConditionToTrue
      const cond = statement.findDirectExpression(Expressions.Cond);
      if (cond !== undefined) {
        yield emit('CheckRemoval', rangeOf(cond), TRUE_CONDITION);
      }
    } else if (kind instanceof Statements.Return && !endsUnit(statement, ctx.enclosing(statement))) {
      yield emit('ReturnRemoval', rangeOf(statement), '');
    }
  },
});

function inLoop(enclosing: readonly Nodes.StructureNode[]): boolean {
  return enclosing.some((s) => LOOPS.some((t) => s.get() instanceof t));
}

/** Whether the statement is the last one of the method, form or function body: removing it changes nothing. */
function endsUnit(statement: Nodes.StatementNode, enclosing: readonly Nodes.StructureNode[]): boolean {
  // abaplint wraps a plain statement in a Normal structure: [Normal, Body, Method]
  const [wrapper, body, unit] = enclosing;
  if (
    wrapper === undefined ||
    !(wrapper.get() instanceof Structures.Normal) ||
    body === undefined ||
    !(body.get() instanceof Structures.Body) ||
    unit === undefined ||
    ![Structures.Method, Structures.Form, Structures.FunctionModule].some((t) => unit.get() instanceof t)
  ) {
    return false;
  }
  const code = body
    .getChildren()
    .filter((c) =>
      c instanceof Nodes.StatementNode ? isCodeStatement(c) : c.findAllStatementNodes().some(isCodeStatement),
    );
  return code[code.length - 1] === wrapper;
}

export const abapCaseSwitch = defineAbapMutator({
  name: 'AbapCaseSwitch',
  origin: 'abap',
  description:
    'Removes branches: WHEN / WHEN OTHERS in CASE, WHEN in SWITCH #( ), the ELSE value of SWITCH #( ) and COND #( )',
  operators: ['CaseWhenRemoval', 'CaseWhenOthersRemoval', 'SwitchWhenRemoval', 'ElseValueRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    const kind = statement.get();
    if (kind instanceof Statements.When) {
      // The whole branch: values that matched it fall through to the other branches (or WHEN OTHERS)
      const [branch, construct] = ctx.enclosing(statement);
      const branches = construct?.getChildren().filter((c) => c instanceof Nodes.StructureNode) ?? [];
      if (branch !== undefined && construct?.get() instanceof Structures.Case && branches.length > 1) {
        yield emit('CaseWhenRemoval', tokenRange(branch.getFirstToken(), branch.getLastToken()), '');
      }
    } else if (kind instanceof Statements.WhenOthers) {
      // Same text as BlockStatement.WhenOthersBodyRemoval
      const body = ctx.bodyOf(statement)?.statements ?? [];
      const firstStatement = body[0];
      const lastStatement = body[body.length - 1];
      if (firstStatement !== undefined && lastStatement !== undefined) {
        yield emit(
          'CaseWhenOthersRemoval',
          { start: rangeOf(firstStatement).start, end: rangeOf(lastStatement).end },
          '',
        );
      }
    }
    for (const body of statement.findAllExpressionsRecursive(Expressions.SwitchBody)) {
      const children = body.getChildren();
      const whens = children.flatMap((c, i) => (isToken(c, 'WHEN') ? [i] : []));
      for (const index of whens.length > 1 ? whens : []) {
        const end = children.findIndex((c, i) => i > index && (isToken(c, 'WHEN') || isToken(c, 'ELSE')));
        const last = children[(end === -1 ? children.length : end) - 1];
        if (last !== undefined) {
          yield emit(
            'SwitchWhenRemoval',
            { start: rangeOf(children[index]!.getFirstToken()).start, end: rangeOf(last.getLastToken()).end },
            '',
          );
        }
      }
      yield* elseRemoval(children, emit);
    }
    for (const body of statement.findAllExpressionsRecursive(Expressions.CondBody)) {
      yield* elseRemoval(body.getChildren(), emit);
    }
  },
});

/** `ELSE value` of SWITCH #( ) or COND #( ) removed: the result is the initial value of the type. */
function* elseRemoval(children: readonly (Nodes.ExpressionNode | Nodes.TokenNode)[], emit: Emit) {
  const index = children.findIndex((c) => isToken(c, 'ELSE'));
  const last = children[children.length - 1];
  if (index !== -1 && last !== undefined && index < children.length - 1) {
    yield emit(
      'ElseValueRemoval',
      { start: rangeOf(children[index]!.getFirstToken()).start, end: rangeOf(last.getLastToken()).end },
      '',
    );
  }
}

export const abapException = defineAbapMutator({
  name: 'AbapException',
  origin: 'abap',
  description: 'Removes RAISE EXCEPTION, widens CATCH cx_… to CATCH cx_root',
  operators: ['RaiseRemoval', 'CatchToCxRoot'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    const kind = statement.get();
    if (
      kind instanceof Statements.Raise &&
      statement.getTokens().some((t) => t.getStr().toUpperCase() === 'EXCEPTION')
    ) {
      yield emit('RaiseRemoval', rangeOf(statement), '');
    }
    if (!(kind instanceof Statements.Catch)) {
      return;
    }
    const names = statement.findDirectExpressions(Expressions.ClassName);
    const first = names[0];
    const last = names[names.length - 1];
    const into = statement.findDirectExpression(Expressions.Target);
    const [branch, construct] = ctx.enclosing(statement);
    const catches = construct?.findDirectStructures(Structures.Catch) ?? [];
    if (
      first === undefined ||
      last === undefined ||
      names.some((n) => n.concatTokens().toUpperCase() === 'CX_ROOT') ||
      // A later CATCH would be unreachable after CATCH cx_root
      catches[catches.length - 1] !== branch ||
      // INTO a variable typed for the specific class would no longer fit
      (into !== undefined && into.findFirstExpression(Expressions.InlineData) === undefined)
    ) {
      return;
    }
    yield emit(
      'CatchToCxRoot',
      tokenRange(first.getFirstToken(), last.getLastToken()),
      inCaseOf(first.concatTokens(), 'cx_root'),
    );
  },
});
