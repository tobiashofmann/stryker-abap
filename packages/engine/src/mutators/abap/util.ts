// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes, Statements, type Token } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import type { SourceRange } from '../../source.js';
import type { AbapMutation, AbapNode, MutatorContext } from '../abap-mutator.js';
import { relationalReplacements } from '../stryker/equality-operator.js';
import { builtinCalls, callName, inCaseOf, isToken, mutableStatement, scopeOf, tokenRange } from '../stryker/util.js';

export { TRUE_CONDITION } from '../stryker/util.js';

/**
 * The Open SQL statement an `AbapSql*` group may look at, or `undefined`: `SELECT` (also `SELECT … ENDSELECT`)
 * that opens no chain. The Stryker groups and the other ABAP groups never look into Open SQL.
 */
export function sqlStatement(node: AbapNode): Nodes.StatementNode | undefined {
  if (!(node instanceof Nodes.StatementNode)) {
    return undefined;
  }
  const statement = node.get();
  return statement instanceof Statements.Select ||
    (statement instanceof Statements.SelectLoop && node.getColon() === undefined)
    ? node
    : undefined;
}

/** A mutation in `statement`, with the scope the statement needs. */
export type Emit = (operator: string, range: SourceRange, replacement: string) => AbapMutation;

/** The statement for an ABAP group (see {@link mutableStatement}) and a helper that adds the scope. */
export function abapStatement(
  node: AbapNode,
  ctx: MutatorContext,
): { statement: Nodes.StatementNode; emit: Emit } | undefined {
  const statement = mutableStatement(node);
  if (statement === undefined) {
    return undefined;
  }
  const scope = scopeOf(statement, ctx);
  return { statement, emit: (operator, range, replacement) => ({ operator, range, replacement, scope }) };
}

/** The same for Open SQL statements (see {@link sqlStatement}). */
export function abapSqlStatement(
  node: AbapNode,
  ctx: MutatorContext,
): { statement: Nodes.StatementNode; emit: Emit } | undefined {
  const statement = sqlStatement(node);
  if (statement === undefined) {
    return undefined;
  }
  const scope = scopeOf(statement, ctx);
  return { statement, emit: (operator, range, replacement) => ({ operator, range, replacement, scope }) };
}

/** Range of the statement without its closing period: `APPEND x TO t` of `APPEND x TO t.` */
export function withoutPeriod(statement: Nodes.StatementNode): SourceRange {
  const tokens = statement.getTokens();
  const last = tokens[tokens.length - 1];
  const end = last !== undefined && last.getStr() === '.' && tokens.length > 1 ? tokens[tokens.length - 2] : last;
  return tokenRange(tokens[0]!, end);
}

/**
 * Whether the statement declares something inline (`DATA(x)`, `FIELD-SYMBOL(<fs>)`): removing it would leave later
 * uses undeclared.
 */
export function declaresInline(statement: Nodes.StatementNode): boolean {
  return (
    statement.findFirstExpression(Expressions.InlineData) !== undefined ||
    statement.findFirstExpression(Expressions.InlineFS) !== undefined
  );
}

/** Direct token children of a node, in order. */
export function directTokens(node: Nodes.StatementNode | Nodes.ExpressionNode): Token[] {
  return node
    .getChildren()
    .filter((c): c is Nodes.TokenNode => c instanceof Nodes.TokenNode)
    .map((c) => c.getFirstToken());
}

/** Value of an integer literal (`Integer` expression, also `-1`), or `undefined`. */
export function integerValue(node: Nodes.ExpressionNode | undefined): bigint | undefined {
  if (node === undefined || !(node.get() instanceof Expressions.Integer)) {
    return undefined;
  }
  const text = node.concatTokens().replace(/\s+/g, '');
  return /^-?\d+$/.test(text) ? BigInt(text) : undefined;
}

/** The integer literal a source consists of, if it is nothing else (`1`, `-1`). */
export function integerSource(source: Nodes.ExpressionNode | undefined): bigint | undefined {
  if (source === undefined || source.getChildren().length !== 1) {
    return undefined;
  }
  const constant = source.findDirectExpression(Expressions.Constant);
  const integer = constant?.getChildren().length === 1 ? constant.findDirectExpression(Expressions.Integer) : undefined;
  return integerValue(integer ?? source.findDirectExpression(Expressions.Integer));
}

/**
 * Calls of the function `name` (upper case) whose result can become `0`. Left out if the call is compared with the
 * literal `0`: `0 > 0` is the constant condition ConditionalExpression and EqualityOperator already test.
 */
export function callsToZero(statement: Nodes.StatementNode, name: string): Nodes.ExpressionNode[] {
  const compared = new Set<Nodes.ExpressionNode>();
  for (const compare of statement.findAllExpressionsRecursive(Expressions.Compare)) {
    const sources = compare.findDirectExpressions(Expressions.Source);
    if (compare.findDirectExpression(Expressions.CompareOperator) && sources.some((s) => integerSource(s) === 0n)) {
      sources.map(callSource).forEach((call) => call !== undefined && compared.add(call));
    }
  }
  return builtinCalls(statement).filter((call) => callName(call) === name && !compared.has(call));
}

/** The function call a source consists of, if it is nothing else. */
export function callSource(source: Nodes.ExpressionNode): Nodes.ExpressionNode | undefined {
  const chain =
    source.getChildren().length === 1 ? source.findDirectExpression(Expressions.MethodCallChain) : undefined;
  return chain?.getChildren().length === 1 ? chain.findDirectExpression(Expressions.MethodCall) : undefined;
}

/** Predicates `IS [NOT] INITIAL|BOUND|ASSIGNED|SUPPLIED` of a comparison. */
export interface Predicate {
  /** `INITIAL`, `BOUND`, … in upper case */
  readonly keyword: string;
  readonly negated: boolean;
  /** From `IS` to the keyword */
  readonly range: SourceRange;
  /** The same predicate negated, in the case style of the original */
  readonly negation: string;
}

export function predicateOf(compare: Nodes.ExpressionNode): Predicate | undefined {
  const tokens = directTokens(compare);
  const is = tokens.findIndex((t) => t.getStr().toUpperCase() === 'IS');
  if (is === -1) {
    return undefined;
  }
  const isToken = tokens[is]!;
  const negated = tokens[is + 1]?.getStr().toUpperCase() === 'NOT';
  const keywordToken = tokens[is + (negated ? 2 : 1)];
  if (keywordToken === undefined) {
    return undefined;
  }
  const keyword = keywordToken.getStr();
  const negation = negated
    ? `${isToken.getStr()} ${keyword}`
    : `${isToken.getStr()} ${inCaseOf(isToken.getStr(), 'NOT')} ${keyword}`;
  return { keyword: keyword.toUpperCase(), negated, range: tokenRange(isToken, keywordToken), negation };
}

/** `[NOT] BETWEEN` and `[NOT] IN` of a comparison: the keyword with an optional `NOT` before it. */
export interface Membership {
  /** `BETWEEN` or `IN` in upper case */
  readonly keyword: string;
  readonly negated: boolean;
  readonly range: SourceRange;
  readonly negation: string;
}

export function membershipOf(compare: Nodes.ExpressionNode): Membership | undefined {
  const children = compare.getChildren();
  for (let i = 1; i < children.length; i++) {
    const child = children[i];
    if (!isToken(child, 'BETWEEN') && !isToken(child, 'IN')) {
      continue;
    }
    const keywordToken = child.getFirstToken();
    const previous = children[i - 1];
    const negated = isToken(previous, 'NOT');
    const keyword = keywordToken.getStr();
    return negated
      ? {
          keyword: keyword.toUpperCase(),
          negated,
          range: tokenRange(previous.getFirstToken(), keywordToken),
          negation: keyword,
        }
      : {
          keyword: keyword.toUpperCase(),
          negated,
          range: tokenRange(keywordToken),
          negation: `${inCaseOf(keyword, 'NOT')} ${keyword}`,
        };
  }
  return undefined;
}

/** CO ↔ CN, CA ↔ NA, CS ↔ NS, CP ↔ NP: operator name and replacement keyword. */
export const STRING_COMPARE_NEGATIONS: Readonly<Record<string, readonly [string, string]>> = {
  CO: ['CoToCn', 'CN'],
  CN: ['CnToCo', 'CO'],
  CA: ['CaToNa', 'NA'],
  NA: ['NaToCa', 'CA'],
  CS: ['CsToNs', 'NS'],
  NS: ['NsToCs', 'CS'],
  CP: ['CpToNp', 'NP'],
  NP: ['NpToCp', 'CP'],
};

/** The negation of a relational or string comparison operator: `>` → `<=`, `CO` → `CN`. */
export function operatorNegation(op: Nodes.ExpressionNode): { range: SourceRange; replacement: string } | undefined {
  const tokens = op.getTokens();
  const first = tokens[0];
  const last = tokens[tokens.length - 1];
  if (first === undefined || last === undefined) {
    return undefined;
  }
  const text = tokens.map((t) => t.getStr()).join('');
  const range = tokenRange(first, last);
  const relational = relationalReplacements(text).find((r) => r.operator.endsWith('Negation'));
  if (relational !== undefined) {
    return { range, replacement: relational.replacement };
  }
  const swap = STRING_COMPARE_NEGATIONS[text.toUpperCase()];
  return swap === undefined ? undefined : { range, replacement: inCaseOf(text, swap[1]) };
}

/**
 * The smallest text change that negates one comparison, with the same text as the group that owns the
 * comparison (EqualityOperator, AbapStringCompare, AbapInitialCheck, AbapInterval, BooleanLiteral.NotRemoval,
 * AbapItabRead), so the duplicate check keeps a single mutant. `undefined` if there is no such change.
 */
export function compareNegation(
  compare: Nodes.ExpressionNode,
  ctx: MutatorContext,
  keyword: KeywordCase,
): { range: SourceRange; replacement: string } | undefined {
  const [first] = compare.getChildren();
  if (isToken(first, 'NOT')) {
    return { range: tokenRange(first.getFirstToken()), replacement: '' };
  }
  const op = compare.findDirectExpression(Expressions.CompareOperator);
  if (op !== undefined) {
    return operatorNegation(op);
  }
  const predicate = predicateOf(compare);
  if (predicate !== undefined) {
    return { range: predicate.range, replacement: predicate.negation };
  }
  const membership = membershipOf(compare);
  if (membership !== undefined) {
    return { range: membership.range, replacement: membership.negation };
  }
  const call = compare.findDirectExpression(Expressions.MethodCallChain);
  if (call !== undefined && compare.getChildren().length === 1) {
    const range = rangeOf(call);
    return { range, replacement: `${keyword('NOT')} ${ctx.textOf(range)}` };
  }
  return undefined;
}

/** Writes a keyword in the case style of a statement. */
export type KeywordCase = (keyword: string) => string;

/** Keywords that show the case style of a statement; identifiers (`lv_x`, `line_exists`) do not. */
const STYLE_KEYWORDS = new Set(
  (
    'IF ELSEIF CHECK WHILE NOT AND OR EQUIV IS IN BETWEEN INITIAL BOUND ASSIGNED SUPPLIED VALUE COND SWITCH ' +
    'REDUCE NEW CONV CAST CORRESPONDING WHEN THEN ELSE LOOP AT INTO DO TIMES READ TABLE WITH KEY APPEND ' +
    'INSERT TO INDEX DATA DELETE MODIFY SORT BY RETURN EXIT CONTINUE RAISE EXCEPTION TYPE CATCH MESSAGE ' +
    'SELECT FROM WHERE UP ROWS COLLECT TRANSLATE REPLACE CASE FIELD-SYMBOL ASSIGN'
  ).split(' '),
);

/**
 * The case style of the statement's keywords: the first keyword decides (`if` → lower case), upper case if there
 * is none (`rv_result = xsdbool( … )`).
 */
export function keywordCaseOf(statement: Nodes.StatementNode): KeywordCase {
  const sample = statement.getTokens().find((t) => STYLE_KEYWORDS.has(t.getStr().toUpperCase()));
  return (keyword) => (sample === undefined ? keyword.toUpperCase() : inCaseOf(sample.getStr(), keyword));
}
