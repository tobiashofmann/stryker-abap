// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator, type AbapMutation, type AbapNode, type MutatorContext } from '../abap-mutator.js';
import { relationalReplacements } from '../stryker/equality-operator.js';
import { formatLiteral, inCaseOf, isToken, literalOf, parseLiteral, tokenRange } from '../stryker/util.js';
import {
  STRING_COMPARE_NEGATIONS,
  TRUE_CONDITION,
  abapStatement,
  compareNegation,
  integerSource,
  keywordCaseOf,
  membershipOf,
  predicateOf,
} from './util.js';

/** Negation (and optionally removal) of the predicates `IS [NOT] <keyword>` of the given keywords. */
function* predicateMutations(
  node: AbapNode,
  ctx: MutatorContext,
  operators: Readonly<Record<string, { positive: string; negative: string; removal?: string }>>,
): Generator<AbapMutation> {
  const found = abapStatement(node, ctx);
  if (found === undefined) {
    return;
  }
  for (const compare of found.statement.findAllExpressionsRecursive(Expressions.Compare)) {
    const predicate = predicateOf(compare);
    const names = predicate === undefined ? undefined : operators[predicate.keyword];
    if (predicate === undefined || names === undefined) {
      continue;
    }
    yield found.emit(predicate.negated ? names.negative : names.positive, predicate.range, predicate.negation);
    if (names.removal !== undefined) {
      yield found.emit(names.removal, rangeOf(compare), TRUE_CONDITION);
    }
  }
}

export const abapInitialCheck = defineAbapMutator({
  name: 'AbapInitialCheck',
  origin: 'abap',
  description: 'Negates initial checks: IS INITIAL ↔ IS NOT INITIAL',
  operators: ['IsInitialNegation', 'IsNotInitialNegation'],
  mutate: (node, ctx) =>
    predicateMutations(node, ctx, { INITIAL: { positive: 'IsInitialNegation', negative: 'IsNotInitialNegation' } }),
});

export const abapReferenceCheck = defineAbapMutator({
  name: 'AbapReferenceCheck',
  origin: 'abap',
  description:
    'Negates or removes reference and field symbol checks: IS BOUND ↔ IS NOT BOUND, IS ASSIGNED ↔ IS NOT ASSIGNED, IS INSTANCE OF ↔ IS NOT INSTANCE OF',
  operators: [
    'IsBoundNegation',
    'IsNotBoundNegation',
    'BoundCheckRemoval',
    'IsAssignedNegation',
    'IsNotAssignedNegation',
    'AssignedCheckRemoval',
    'IsInstanceOfNegation',
    'IsNotInstanceOfNegation',
  ],
  mutate: (node, ctx) =>
    predicateMutations(node, ctx, {
      BOUND: { positive: 'IsBoundNegation', negative: 'IsNotBoundNegation', removal: 'BoundCheckRemoval' },
      ASSIGNED: { positive: 'IsAssignedNegation', negative: 'IsNotAssignedNegation', removal: 'AssignedCheckRemoval' },
      INSTANCE: { positive: 'IsInstanceOfNegation', negative: 'IsNotInstanceOfNegation' },
    }),
});

export const abapSuppliedCheck = defineAbapMutator({
  name: 'AbapSuppliedCheck',
  origin: 'abap',
  description: 'Negates checks of optional parameters: IS SUPPLIED ↔ IS NOT SUPPLIED',
  operators: ['IsSuppliedNegation', 'IsNotSuppliedNegation'],
  mutate: (node, ctx) =>
    predicateMutations(node, ctx, {
      SUPPLIED: { positive: 'IsSuppliedNegation', negative: 'IsNotSuppliedNegation' },
    }),
});

export const abapSubrc = defineAbapMutator({
  name: 'AbapSubrc',
  origin: 'abap',
  description: 'Negates or removes return code checks: sy-subrc = 0 ↔ sy-subrc <> 0',
  operators: ['SubrcEqualityNegation', 'SubrcInequalityNegation', 'SubrcCheckRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const compare of found.statement.findAllExpressionsRecursive(Expressions.Compare)) {
      const [left, op, right, ...rest] = compare.getChildren();
      if (
        rest.length > 0 ||
        !(left instanceof Nodes.ExpressionNode) ||
        !(op instanceof Nodes.ExpressionNode) ||
        !(op.get() instanceof Expressions.CompareOperator) ||
        !(right instanceof Nodes.ExpressionNode) ||
        left.concatTokens().replace(/\s+/g, '').toUpperCase() !== 'SY-SUBRC' ||
        integerSource(right) !== 0n
      ) {
        continue;
      }
      const negation = relationalReplacements(op.concatTokens().replace(/\s+/g, '')).find(
        (r) => r.operator === 'EqualityNegation' || r.operator === 'InequalityNegation',
      );
      if (negation === undefined) {
        continue;
      }
      yield found.emit(`Subrc${negation.operator}`, rangeOf(op), negation.replacement);
      yield found.emit('SubrcCheckRemoval', rangeOf(compare), TRUE_CONDITION);
    }
  },
});

export const abapStringCompare = defineAbapMutator({
  name: 'AbapStringCompare',
  origin: 'abap',
  description: 'Negates string comparison operators: CO ↔ CN, CA ↔ NA, CS ↔ NS, CP ↔ NP',
  operators: Object.values(STRING_COMPARE_NEGATIONS).map(([operator]) => operator),
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const op of found.statement.findAllExpressionsRecursive(Expressions.CompareOperator)) {
      const text = op.concatTokens();
      const swap = STRING_COMPARE_NEGATIONS[text.toUpperCase()];
      if (swap !== undefined) {
        yield found.emit(swap[0], rangeOf(op), inCaseOf(text, swap[1]));
      }
    }
  },
});

export const abapPattern = defineAbapMutator({
  name: 'AbapPattern',
  origin: 'abap',
  description: "Moves the wildcard of a CP/NP pattern literal: 'abc*' ↔ '*abc'",
  operators: ['PrefixToSuffix', 'SuffixToPrefix'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const compare of found.statement.findAllExpressionsRecursive(Expressions.Compare)) {
      const op = compare.findDirectExpression(Expressions.CompareOperator)?.concatTokens().toUpperCase();
      const token = literalOf(compare.findDirectExpressions(Expressions.Source)[1]);
      const literal = token === undefined ? undefined : parseLiteral(token.getStr());
      if ((op !== 'CP' && op !== 'NP') || token === undefined || literal === undefined) {
        continue;
      }
      const { value } = literal;
      // A pattern with escapes (#) or a single wildcard is left alone
      if (value.length < 2 || value.includes('#')) {
        continue;
      }
      if (value.endsWith('*') && !value.startsWith('*')) {
        const replacement = formatLiteral({ ...literal, value: `*${value.slice(0, -1)}` });
        yield found.emit('PrefixToSuffix', tokenRange(token), replacement);
      } else if (value.startsWith('*') && !value.endsWith('*')) {
        const replacement = formatLiteral({ ...literal, value: `${value.slice(1)}*` });
        yield found.emit('SuffixToPrefix', tokenRange(token), replacement);
      }
    }
  },
});

export const abapInterval = defineAbapMutator({
  name: 'AbapInterval',
  origin: 'abap',
  description: 'Negates interval and range checks: BETWEEN ↔ NOT BETWEEN, IN ↔ NOT IN',
  operators: ['BetweenNegation', 'NotBetweenNegation', 'InNegation', 'NotInNegation'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const compare of found.statement.findAllExpressionsRecursive(Expressions.Compare)) {
      const membership = membershipOf(compare);
      if (membership === undefined) {
        continue;
      }
      const name = membership.keyword === 'BETWEEN' ? 'Between' : 'In';
      yield found.emit(
        membership.negated ? `Not${name}Negation` : `${name}Negation`,
        membership.range,
        membership.negation,
      );
    }
  },
});

export const abapEquiv = defineAbapMutator({
  name: 'AbapEquiv',
  origin: 'abap',
  description: 'Replaces the logical equivalence: EQUIV → AND / OR',
  operators: ['EquivToAnd', 'EquivToOr'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    for (const cond of found.statement.findAllExpressionsRecursive(Expressions.Cond)) {
      for (const child of cond.getChildren()) {
        if (isToken(child, 'EQUIV')) {
          const token = child.getFirstToken();
          yield found.emit('EquivToAnd', tokenRange(token), inCaseOf(token.getStr(), 'AND'));
          yield found.emit('EquivToOr', tokenRange(token), inCaseOf(token.getStr(), 'OR'));
        }
      }
    }
  },
});

const BOOL_FUNCTIONS = new Set(['XSDBOOL', 'BOOLC']);

export const abapBoolFunction = defineAbapMutator({
  name: 'AbapBoolFunction',
  origin: 'abap',
  description:
    'Negates the condition of xsdbool( c ) and boolc( c ): a single comparison like EqualityOperator does, else NOT ( c )',
  operators: ['ConditionNegation'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const keyword = keywordCaseOf(found.statement);
    for (const source of found.statement.findAllExpressionsRecursive(Expressions.Source)) {
      const [name] = source.getChildren();
      const cond = source.findDirectExpression(Expressions.Cond);
      if (!(name instanceof Nodes.TokenNode) || !BOOL_FUNCTIONS.has(name.concatTokens().toUpperCase()) || !cond) {
        continue;
      }
      const [only, ...more] = cond.getChildren();
      const single =
        more.length === 0 && only instanceof Nodes.ExpressionNode && only.get() instanceof Expressions.Compare
          ? compareNegation(only, ctx, keyword)
          : undefined;
      if (single !== undefined) {
        yield found.emit('ConditionNegation', single.range, single.replacement);
      } else {
        const range = rangeOf(cond);
        yield found.emit('ConditionNegation', range, `${keyword('NOT')} ( ${ctx.textOf(range)} )`);
      }
    }
  },
});
