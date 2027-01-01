// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes, Statements, type Token } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import type { SourceRange } from '../../source.js';
import type { AbapMutation, AbapNode, MutatorContext } from '../abap-mutator.js';

/** The logical expressions that replace a condition (ABAP has no `true`/`false` literal for conditions). */
export const TRUE_CONDITION = 'abap_true = abap_true';
export const FALSE_CONDITION = 'abap_true = abap_false';

/** Range from the start of `first` to the end of `last` (end exclusive). */
export function tokenRange(first: Token, last: Token = first): SourceRange {
  return { start: rangeOf(first).start, end: rangeOf(last).end };
}

/** Whether the node is a token with the given text, case insensitive. */
export function isToken(node: unknown, text: string): node is Nodes.TokenNode {
  return node instanceof Nodes.TokenNode && node.getFirstToken().getStr().toUpperCase() === text.toUpperCase();
}

/** Upper case keyword in the case style of the original: `lt` stays lower case, `LT` and `Lt` become upper case. */
export function inCaseOf(original: string, keyword: string): string {
  return original === original.toLowerCase() ? keyword.toLowerCase() : keyword.toUpperCase();
}

/** Open SQL statements: their conditions and operators belong to the `AbapSql*` groups, not to the Stryker groups. */
export const OPEN_SQL = [
  Statements.Select,
  Statements.SelectLoop,
  Statements.InsertDatabase,
  Statements.UpdateDatabase,
  Statements.ModifyDatabase,
  Statements.DeleteDatabase,
  Statements.OpenCursor,
  Statements.With,
  Statements.WithLoop,
] as const;

/**
 * The statement a Stryker group may look at, or `undefined`: the node must be a statement and not Open SQL. A block
 * header that is part of a chain (`IF: …`) cannot be switched and is left out; `findMutations` fits the mutations of
 * other chained statements (`ADD: 1 TO a, 2 TO b.`) into the chain.
 */
export function mutableStatement(node: AbapNode): Nodes.StatementNode | undefined {
  if (!(node instanceof Nodes.StatementNode) || isChainedHeader(node)) {
    return undefined;
  }
  const statement = node.get();
  return OPEN_SQL.some((t) => statement instanceof t) ? undefined : node;
}

function isChainedHeader(node: Nodes.StatementNode): boolean {
  return node.getColon() !== undefined && BLOCK_HEADERS.some((t) => node.get() instanceof t);
}

/** `block` for mutations in a block header (`IF`, `WHILE`, `LOOP`, ...), whose whole construct is duplicated. */
export function scopeOf(node: Nodes.StatementNode, ctx: MutatorContext): AbapMutation['scope'] {
  const statement = node.get();
  return BLOCK_HEADERS.some((t) => statement instanceof t) || ctx.bodyOf(node) !== undefined ? 'block' : 'statement';
}

/**
 * Statements that open or continue a block. Decided by type, not by the presence of a `Body`:
 * abaplint leaves the `Body` out of empty blocks, and `CASE` has `WHEN` structures instead of a body.
 */
export const BLOCK_HEADERS = [
  Statements.If,
  Statements.ElseIf,
  Statements.Else,
  Statements.While,
  Statements.Loop,
  Statements.LoopAtScreen,
  Statements.Do,
  Statements.Case,
  Statements.CaseType,
  Statements.When,
  Statements.WhenType,
  Statements.WhenOthers,
  Statements.Try,
  Statements.Catch,
  Statements.Cleanup,
  Statements.At,
  Statements.AtFirst,
  Statements.AtLast,
  Statements.OnChange,
  Statements.Provide,
] as const;

/** Built-in function calls in the statement (`to_upper( … )`, `contains( … )`): a method call without receiver. */
export function builtinCalls(node: Nodes.StatementNode): Nodes.ExpressionNode[] {
  const calls: Nodes.ExpressionNode[] = [];
  for (const chain of node.findAllExpressionsRecursive(Expressions.MethodCallChain)) {
    const children = chain.getChildren();
    const [first] = children;
    if (
      children.length === 1 &&
      first instanceof Nodes.ExpressionNode &&
      first.get() instanceof Expressions.MethodCall
    ) {
      calls.push(first);
    }
  }
  return calls;
}

/** Name of a method call (`MethodCall` expression), upper case. */
export function callName(call: Nodes.ExpressionNode): string {
  return call.findDirectExpression(Expressions.MethodName)?.getFirstToken().getStr().toUpperCase() ?? '';
}

/**
 * The source passed to the named parameter of a call (`val = x`), or the only positional argument for `val`. Parameters
 * of calls nested in the arguments (`condense( substring( val = x … ) )`) are not those of this call.
 */
export function callArgument(call: Nodes.ExpressionNode, parameter: string): Nodes.ExpressionNode | undefined {
  const param = call.findDirectExpression(Expressions.MethodCallParam);
  if (param === undefined) {
    return undefined;
  }
  const named = param.findDirectExpression(Expressions.ParameterListS);
  for (const p of named?.findDirectExpressions(Expressions.ParameterS) ?? []) {
    const name = p.findDirectExpression(Expressions.ParameterName)?.getFirstToken().getStr().toUpperCase();
    if (name === parameter.toUpperCase()) {
      return p.findDirectExpression(Expressions.Source);
    }
  }
  return parameter.toUpperCase() === 'VAL' ? param.findDirectExpression(Expressions.Source) : undefined;
}

/** The single character or string literal token a source consists of, if it is nothing else. */
export function literalOf(source: Nodes.ExpressionNode | undefined): Token | undefined {
  if (source === undefined || source.getChildren().length !== 1) {
    return undefined;
  }
  const constant = source.findDirectExpression(Expressions.Constant);
  const text = constant?.findDirectExpression(Expressions.ConstantString);
  if (constant === undefined || constant.getChildren().length !== 1 || text === undefined) {
    return undefined;
  }
  return text.getChildren().length === 1 ? text.getFirstToken() : undefined;
}

/** A character literal (`'…'`) or string literal (`` `…` ``), split into delimiter and value. */
export interface Literal {
  readonly delimiter: "'" | '`';
  readonly value: string;
}

export function parseLiteral(text: string): Literal | undefined {
  const delimiter = text[0];
  if ((delimiter !== "'" && delimiter !== '`') || text.length < 2 || text[text.length - 1] !== delimiter) {
    return undefined;
  }
  return {
    delimiter,
    value: text
      .slice(1, -1)
      .split(delimiter + delimiter)
      .join(delimiter),
  };
}

export function formatLiteral(literal: Literal): string {
  const { delimiter, value } = literal;
  return delimiter + value.split(delimiter).join(delimiter + delimiter) + delimiter;
}

/**
 * Literals that name things in statements that also carry data: message class, type and number of
 * `MESSAGE` (`ID 'ZMSG' TYPE 'E' NUMBER '001'`, `DISPLAY LIKE 'E'`; text and `WITH` values stay
 * mutable) and the parameter ID of `SET`/`GET PARAMETER ID 'BUK'`,
 * and every dynamic name in parentheses (`WITH KEY ('NAME') = x`, `CREATE OBJECT o TYPE ('ZCL_X')`).
 */
export function namingTokens(statement: Nodes.StatementNode): Set<Token> {
  const naming = new Set<Token>();
  const type = statement.get();
  for (const dynamic of statement.findAllExpressionsRecursive(Expressions.Dynamic)) {
    dynamic.findAllExpressionsRecursive(Expressions.ConstantString).forEach((t) => naming.add(t.getFirstToken()));
  }
  if (type instanceof Statements.Message) {
    const data = new Set(
      statement.findAllExpressions(Expressions.MessageSourceSource).flatMap((s) => s.getAllTokens()),
    );
    for (const text of statement.findAllExpressionsRecursive(Expressions.ConstantString)) {
      if (!data.has(text.getFirstToken())) {
        naming.add(text.getFirstToken());
      }
    }
  } else if (type instanceof Statements.SetParameter || type instanceof Statements.GetParameter) {
    const children = statement.getChildren();
    const id = children.findIndex(
      (c) => c instanceof Nodes.TokenNode && c.getFirstToken().getStr().toUpperCase() === 'ID',
    );
    const source = children[id + 1];
    if (id >= 0 && source instanceof Nodes.ExpressionNode) {
      source.findAllExpressionsRecursive(Expressions.ConstantString).forEach((t) => naming.add(t.getFirstToken()));
    }
  }
  return naming;
}
