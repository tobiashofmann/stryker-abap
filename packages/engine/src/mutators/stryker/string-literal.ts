// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Statements } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator } from '../abap-mutator.js';
import { regexLiterals } from './regex.js';
import { formatLiteral, mutableStatement, namingTokens, parseLiteral, scopeOf, tokenRange } from './util.js';

const FILLED = 'Stryker was here!';

/** `'X'` and `' '` are boolean values; BooleanLiteral mutates them. */
const BOOLEAN_CHARS = new Set(["'X'", "' '"]);

/**
 * Statements whose literals all name things (authorization objects and fields, function modules,
 * transaction codes and their options), not data.
 */
const NAMING_STATEMENTS = [Statements.AuthorityCheck, Statements.CallFunction, Statements.CallTransaction] as const;

export const stringLiteral = defineAbapMutator({
  name: 'StringLiteral',
  origin: 'stryker',
  description: "Empties filled text literals ('Hello' → '', `Hello` → ``, |…| → ||) and fills empty ones",
  operators: ['FilledStringToEmpty', 'EmptyStringToFilled', 'TemplateToEmpty'],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined || NAMING_STATEMENTS.some((t) => statement.get() instanceof t)) {
      return;
    }
    const scope = scopeOf(statement, ctx);
    const regexTokens = new Set(regexLiterals(statement));
    const naming = namingTokens(statement);
    for (const text of statement.findAllExpressionsRecursive(Expressions.ConstantString)) {
      const token = text.getFirstToken();
      const literal = text.getChildren().length === 1 ? parseLiteral(token.getStr()) : undefined;
      if (literal === undefined || BOOLEAN_CHARS.has(token.getStr()) || regexTokens.has(token) || naming.has(token)) {
        continue;
      }
      const empty = literal.value.length === 0;
      yield {
        operator: empty ? 'EmptyStringToFilled' : 'FilledStringToEmpty',
        range: tokenRange(token),
        replacement: formatLiteral({ delimiter: literal.delimiter, value: empty ? FILLED : '' }),
        scope,
      };
    }
    for (const template of statement.findAllExpressionsRecursive(Expressions.StringTemplate)) {
      if (template.concatTokens() !== '||') {
        yield { operator: 'TemplateToEmpty', range: rangeOf(template), replacement: '||', scope };
      }
    }
  },
});
