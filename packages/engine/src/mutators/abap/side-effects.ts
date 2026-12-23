// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Statements } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator } from '../abap-mutator.js';
import { literalOf, parseLiteral, formatLiteral, tokenRange } from '../stryker/util.js';
import { abapStatement, directTokens } from './util.js';

export const abapAuthority = defineAbapMutator({
  name: 'AbapAuthority',
  origin: 'abap',
  description: 'Removes AUTHORITY-CHECK (the sy-subrc check after it is inverted by AbapSubrc)',
  operators: ['AuthorityCheckRemoval'],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found !== undefined && found.statement.get() instanceof Statements.AuthorityCheck) {
      yield found.emit('AuthorityCheckRemoval', rangeOf(found.statement), '');
    }
  },
});

/** Message type E becomes W and I: the message no longer stops the processing. */
const ERROR_TYPES: readonly (readonly [string, string])[] = [
  ['ErrorToWarning', 'W'],
  ['ErrorToInfo', 'I'],
];

export const abapSideEffect = defineAbapMutator({
  name: 'AbapSideEffect',
  origin: 'abap',
  description:
    "Removes COMMIT WORK, ROLLBACK WORK, MODIFY ENTITIES and COMMIT ENTITIES, changes MESSAGE type 'E' to 'W' / 'I'",
  operators: [
    'CommitRemoval',
    'RollbackRemoval',
    'ErrorToWarning',
    'ErrorToInfo',
    'ModifyEntitiesRemoval',
    'CommitEntitiesRemoval',
  ],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    const kind = statement.get();
    if (kind instanceof Statements.Commit) {
      yield emit('CommitRemoval', rangeOf(statement), '');
    } else if (kind instanceof Statements.Rollback) {
      yield emit('RollbackRemoval', rangeOf(statement), '');
    } else if (kind instanceof Statements.ModifyEntities) {
      yield emit('ModifyEntitiesRemoval', rangeOf(statement), '');
    } else if (kind instanceof Statements.CommitEntities) {
      yield emit('CommitEntitiesRemoval', rangeOf(statement), '');
    }
    if (!(kind instanceof Statements.Message)) {
      return;
    }
    // MESSAGE e001(cl) …: the first letter is the type
    const typeAndNumber = statement.findFirstExpression(Expressions.MessageTypeAndNumber);
    const token = typeAndNumber?.getFirstToken();
    if (token !== undefined && /^e/i.test(token.getStr())) {
      for (const [operator, type] of ERROR_TYPES) {
        const letter = token.getStr()[0] === 'e' ? type.toLowerCase() : type;
        yield emit(operator, tokenRange(token), letter + token.getStr().slice(1));
      }
    }
    // MESSAGE … TYPE 'E'
    const children = statement.getChildren();
    const typeIndex = directTokens(statement).findIndex((t) => t.getStr().toUpperCase() === 'TYPE');
    if (typeIndex !== -1) {
      const typeToken = directTokens(statement)[typeIndex]!;
      const source = children.find(
        (c, i) =>
          i > children.findIndex((x) => x.getFirstToken() === typeToken) && c.get() instanceof Expressions.Source,
      );
      const literalToken = source === undefined || !('findDirectExpression' in source) ? undefined : literalOf(source);
      const literal = literalToken === undefined ? undefined : parseLiteral(literalToken.getStr());
      if (literalToken !== undefined && literal?.value.toUpperCase() === 'E') {
        for (const [operator, type] of ERROR_TYPES) {
          yield emit(operator, tokenRange(literalToken), formatLiteral({ ...literal, value: type }));
        }
      }
    }
  },
});
