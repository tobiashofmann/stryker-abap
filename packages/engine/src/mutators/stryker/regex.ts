// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Nodes, type Token } from '@abaplint/core';
import * as weaponRegex from 'weapon-regex';
import { defineAbapMutator } from '../abap-mutator.js';
import {
  builtinCalls,
  formatLiteral,
  isToken,
  literalOf,
  mutableStatement,
  parseLiteral,
  scopeOf,
  tokenRange,
} from './util.js';

/**
 * weapon-regex mutator names → operator names. weapon-regex is pinned (2.0.6); with a new version, names that
 * are missing here raise an error in the tests instead of producing unnamed operators.
 */
const OPERATORS: Readonly<Record<string, string>> = {
  'Beginning of line character `^` removal': 'AnchorStartRemoval',
  'End of line character `$` removal': 'AnchorEndRemoval',
  'Beginning of line `^` to beginning of input `\\A` change': 'AnchorStartToInputStart',
  'End of line `$` to end of input `\\z` change': 'AnchorEndToInputEnd',
  'Character class negation': 'CharacterClassNegation',
  'Character class child removal': 'CharacterClassChildRemoval',
  'Character class range modification': 'CharacterClassRangeModification',
  'Character class to `[\\w\\W]` change': 'CharacterClassToAnyChar',
  'Predefined character class negation': 'PredefinedCharacterClassNegation',
  'Predefined character class to character class with its negation change': 'PredefinedCharacterClassToAnyChar',
  'Unicode character class negation': 'UnicodeCharacterClassNegation',
  'Quantifier removal': 'QuantifierRemoval',
  'Quantifier `{n,m}` modification': 'QuantifierRangeModification',
  'Quantifier `{n,}` to `{n-1,}` and `{n+1,}` modification': 'QuantifierMinimumModification',
  'Quantifier `{n,}` to `{n}` change': 'QuantifierMinimumToExact',
  'Quantifier `{n}` to `{0,n}` and `{n,}` change': 'QuantifierExactModification',
  'Short quantifier `*` and `+` to `{n}` change': 'ShortQuantifierToExact',
  'Short quantifier to `{n,}` or `{n,m}` modification': 'ShortQuantifierToRange',
  'Greedy quantifier to reluctant quantifier modification': 'GreedyToReluctant',
  'Lookaround constructs (lookahead, lookbehind) negation': 'LookaroundNegation',
  'Capturing group to non-capturing group modification': 'CapturingToNonCapturingGroup',
};

/** The same mutation level as StrykerJS's own regex mutator. */
const OPTIONS: weaponRegex.MutationOptions = { mutationLevels: [1], flavor: weaponRegex.ParserFlavorJVM };

/** Classes whose `pattern` parameter is a regular expression. */
const REGEX_CLASSES = /\b(CL_ABAP_REGEX|CL_ABAP_MATCHER)\b/i;

/**
 * Literal tokens of the statement that hold a regular expression: `pcre`/`regex` arguments of built-in functions
 * (`matches`, `contains`, `find`, `replace`, `count`, `substring_*`, …), the pattern of `FIND`/`REPLACE … PCRE|REGEX`
 * and the `pattern` of `cl_abap_regex`/`cl_abap_matcher`. String templates are not regex literals here.
 */
export function regexLiterals(statement: Nodes.StatementNode): Token[] {
  const literals: Token[] = [];
  const add = (source: Nodes.ExpressionNode | undefined) => {
    const literal = literalOf(source);
    if (literal !== undefined) {
      literals.push(literal);
    }
  };
  for (const call of builtinCalls(statement)) {
    for (const p of call.findAllExpressions(Expressions.ParameterS)) {
      const name = p.findDirectExpression(Expressions.ParameterName)?.getFirstToken().getStr().toUpperCase();
      if (name === 'PCRE' || name === 'REGEX') {
        add(p.findDirectExpression(Expressions.Source));
      }
    }
  }
  const children = statement.getChildren();
  children.forEach((child, i) => {
    const isRegexType =
      child instanceof Nodes.ExpressionNode &&
      child.get() instanceof Expressions.FindType &&
      (isToken(child.getChildren()[0], 'PCRE') || isToken(child.getChildren()[0], 'REGEX'));
    const next = children[i + 1];
    if (isRegexType && next instanceof Nodes.ExpressionNode && next.get() instanceof Expressions.Source) {
      add(next);
    }
  });
  if (REGEX_CLASSES.test(statement.concatTokens())) {
    for (const p of statement.findAllExpressionsRecursive(Expressions.ParameterS)) {
      if (p.findDirectExpression(Expressions.ParameterName)?.getFirstToken().getStr().toUpperCase() === 'PATTERN') {
        add(p.findDirectExpression(Expressions.Source));
      }
    }
  }
  return literals;
}

function regexMutants(pattern: string): weaponRegex.Mutant[] {
  if (pattern.length === 0) {
    return [];
  }
  try {
    return weaponRegex.mutate(pattern, undefined, OPTIONS);
  } catch {
    // weapon-regex cannot parse the pattern; StrykerJS leaves such patterns alone, too
    return [];
  }
}

export const regex = defineAbapMutator({
  name: 'Regex',
  origin: 'stryker',
  description: 'Mutates regular expression literals (PCRE/POSIX) with weapon-regex, as StrykerJS does',
  operators: [...new Set(Object.values(OPERATORS))],
  *mutate(node, ctx) {
    const statement = mutableStatement(node);
    if (statement === undefined) {
      return;
    }
    for (const token of regexLiterals(statement)) {
      const literal = parseLiteral(token.getStr());
      if (literal === undefined) {
        continue;
      }
      for (const mutant of regexMutants(literal.value)) {
        const operator = OPERATORS[mutant.name];
        if (operator === undefined) {
          throw new Error(`Unknown weapon-regex mutator "${mutant.name}": add an operator name for it.`);
        }
        yield {
          operator,
          range: tokenRange(token),
          replacement: formatLiteral({ delimiter: literal.delimiter, value: mutant.pattern }),
          scope: scopeOf(statement, ctx),
          description: mutant.description,
        };
      }
    }
  },
});
