// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes } from '@abaplint/core';
import { defineAbapMutator, type AbapMutation, type AbapNode, type MutatorContext } from '../abap-mutator.js';
import { isToken, mutableStatement, scopeOf, tokenRange } from './util.js';

type Kind = 'lines' | 'fields';

/**
 * `VALUE #( … )` constructors of the statement whose body only consists of table lines or only of component
 * assignments. Bodies with `BASE`, `FOR`, `LET` or a mix are left alone: emptying them changes more than the content.
 */
function* emptiedValueConstructors(
  node: AbapNode,
  ctx: MutatorContext,
  kind: Kind,
  operator: string,
): Generator<AbapMutation> {
  const statement = mutableStatement(node);
  if (statement === undefined) {
    return;
  }
  for (const source of statement.findAllExpressionsRecursive(Expressions.Source)) {
    const children = source.getChildren();
    const body = source.findDirectExpression(Expressions.ValueBody);
    if (!isToken(children[0], 'VALUE') || body === undefined) {
      continue;
    }
    const parts = body.getChildren();
    const isLine = (c: unknown) => c instanceof Nodes.ExpressionNode && c.get() instanceof Expressions.ValueBodyLine;
    const isField = (c: unknown) => c instanceof Nodes.ExpressionNode && c.get() instanceof Expressions.FieldAssignment;
    const matches = kind === 'lines' ? parts.every(isLine) : parts.every(isField);
    const open = children.find((c) => isToken(c, '('));
    const close = children[children.length - 1];
    if (parts.length === 0 || !matches || open === undefined || !isToken(close, ')')) {
      continue;
    }
    yield {
      operator,
      range: tokenRange(open.getFirstToken(), close.getFirstToken()),
      replacement: '( )',
      scope: scopeOf(statement, ctx),
    };
  }
}

export const arrayDeclaration = defineAbapMutator({
  name: 'ArrayDeclaration',
  origin: 'stryker',
  description: 'Empties table constructors: VALUE #( ( 1 ) ( 2 ) ) → VALUE #( )',
  operators: ['ValueConstructorItemsRemoval'],
  mutate: (node, ctx) => emptiedValueConstructors(node, ctx, 'lines', 'ValueConstructorItemsRemoval'),
});

export const objectLiteral = defineAbapMutator({
  name: 'ObjectLiteral',
  origin: 'stryker',
  description: "Empties structure constructors: VALUE #( a = 'A' b = 1 ) → VALUE #( )",
  operators: ['ValueConstructorFieldsRemoval'],
  mutate: (node, ctx) => emptiedValueConstructors(node, ctx, 'fields', 'ValueConstructorFieldsRemoval'),
});
