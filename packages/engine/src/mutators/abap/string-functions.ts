// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Expressions, Statements } from '@abaplint/core';
import { rangeOf } from '../../parser/abap-project.js';
import { defineAbapMutator } from '../abap-mutator.js';
import { builtinCalls, callArgument, callName, inCaseOf, tokenRange } from '../stryker/util.js';
import { abapStatement, callsToZero, directTokens } from './util.js';

/** String functions swapped for their counterpart: name → [operator, replacement name]. */
const FUNCTION_SWAPS: Readonly<Record<string, readonly [string, string]>> = {
  SHIFT_LEFT: ['ShiftLeftToRight', 'shift_right'],
  SHIFT_RIGHT: ['ShiftRightToLeft', 'shift_left'],
  SUBSTRING_BEFORE: ['SubstringBeforeToAfter', 'substring_after'],
  SUBSTRING_AFTER: ['SubstringAfterToBefore', 'substring_before'],
};

const TRANSLATE_CASES: Readonly<Record<string, readonly [string, string]>> = {
  UPPER: ['TranslateUpperToLower', 'LOWER'],
  LOWER: ['TranslateLowerToUpper', 'UPPER'],
};

export const abapStringFunction = defineAbapMutator({
  name: 'AbapStringFunction',
  origin: 'abap',
  description:
    'Changes string processing: removes condense( ), shift_left ↔ shift_right, substring_before ↔ substring_after, TRANSLATE … UPPER ↔ LOWER CASE, REPLACE ALL ↔ FIRST, strlen( ) → 0, removes CONDENSE and its NO-GAPS',
  operators: [
    'CondenseRemoval',
    'ShiftLeftToRight',
    'ShiftRightToLeft',
    'SubstringBeforeToAfter',
    'SubstringAfterToBefore',
    'TranslateUpperToLower',
    'TranslateLowerToUpper',
    'ReplaceAllToFirst',
    'ReplaceFirstToAll',
    'StrlenToZero',
    'CondenseStatementRemoval',
    'NoGapsRemoval',
  ],
  *mutate(node, ctx) {
    const found = abapStatement(node, ctx);
    if (found === undefined) {
      return;
    }
    const { statement, emit } = found;
    for (const call of builtinCalls(statement)) {
      const name = callName(call);
      const nameToken = call.findDirectExpression(Expressions.MethodName)?.getFirstToken();
      const swap = FUNCTION_SWAPS[name];
      if (swap !== undefined && nameToken !== undefined) {
        yield emit(swap[0], tokenRange(nameToken), inCaseOf(nameToken.getStr(), swap[1]));
      }
      // condense( x ) → x; only a simple argument, so no operator precedence changes around it
      const value = name === 'CONDENSE' ? callArgument(call, 'val') : undefined;
      if (value !== undefined && value.getChildren().length === 1) {
        yield emit('CondenseRemoval', rangeOf(call), ctx.textOf(rangeOf(value)));
      }
    }
    for (const call of callsToZero(statement, 'STRLEN')) {
      yield emit('StrlenToZero', rangeOf(call), '0');
    }
    const kind = statement.get();
    const tokens = directTokens(statement);
    if (kind instanceof Statements.Condense) {
      yield emit('CondenseStatementRemoval', rangeOf(statement), '');
      const no = tokens.findIndex((t) => t.getStr().toUpperCase() === 'NO');
      const gaps = tokens[no + 2];
      if (no !== -1 && gaps?.getStr().toUpperCase() === 'GAPS') {
        yield emit('NoGapsRemoval', tokenRange(tokens[no]!, gaps), '');
      }
    } else if (kind instanceof Statements.Translate) {
      const to = tokens.findIndex((t) => t.getStr().toUpperCase() === 'TO');
      const caseToken = tokens[to + 1];
      const swap = caseToken === undefined ? undefined : TRANSLATE_CASES[caseToken.getStr().toUpperCase()];
      if (
        to !== -1 &&
        caseToken !== undefined &&
        swap !== undefined &&
        tokens[to + 2]?.getStr().toUpperCase() === 'CASE'
      ) {
        yield emit(swap[0], tokenRange(caseToken), inCaseOf(caseToken.getStr(), swap[1]));
      }
    } else if (kind instanceof Statements.Replace) {
      const [, first, second] = tokens;
      const occurrence = `${first?.getStr().toUpperCase()} ${second?.getStr().toUpperCase()}`;
      if (first !== undefined && second !== undefined && occurrence === 'ALL OCCURRENCES') {
        yield emit(
          'ReplaceAllToFirst',
          tokenRange(first, second),
          `${inCaseOf(first.getStr(), 'FIRST')} ${inCaseOf(second.getStr(), 'OCCURRENCE')}`,
        );
      } else if (first !== undefined && second !== undefined && occurrence === 'FIRST OCCURRENCE') {
        yield emit(
          'ReplaceFirstToAll',
          tokenRange(first, second),
          `${inCaseOf(first.getStr(), 'ALL')} ${inCaseOf(second.getStr(), 'OCCURRENCES')}`,
        );
      }
    }
  },
});
