// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { ExpectedMethodMutations } from './expected-table1.js';

/**
 * Regex rows 62–84 of mutator_mapping.md. The row's own mutation (e.g. `^abc` → `abc`) comes from the mapping
 * table; the further mutants of the same pattern were produced by weapon-regex 2.0.6 (mutation level 1, as
 * StrykerJS uses it), reviewed once and frozen here.
 */
export const expectedRegex: readonly ExpectedMethodMutations[] = [
  { rows: [62], group: 'Regex', method: 'regex_anchor_start', mutations: ['AnchorStartRemoval: `^abc` -> `abc`'] },
  { rows: [63], group: 'Regex', method: 'regex_anchor_end', mutations: ['AnchorEndRemoval: `abc$` -> `abc`'] },
  {
    rows: [64],
    group: 'Regex',
    method: 'regex_char_class',
    mutations: ['CharacterClassNegation: `[abc]` -> `[^abc]`'],
  },
  {
    rows: [65],
    group: 'Regex',
    method: 'regex_negated_char_class',
    mutations: ['CharacterClassNegation: `[^abc]` -> `[abc]`'],
  },
  {
    rows: [66],
    group: 'Regex',
    method: 'regex_digit',
    mutations: ['PredefinedCharacterClassNegation: `\\d` -> `\\D`'],
  },
  {
    rows: [67],
    group: 'Regex',
    method: 'regex_non_digit',
    mutations: ['PredefinedCharacterClassNegation: `\\D` -> `\\d`'],
  },
  {
    rows: [68],
    group: 'Regex',
    method: 'regex_whitespace',
    mutations: ['PredefinedCharacterClassNegation: `\\s` -> `\\S`'],
  },
  {
    rows: [69],
    group: 'Regex',
    method: 'regex_non_whitespace',
    mutations: ['PredefinedCharacterClassNegation: `\\S` -> `\\s`'],
  },
  {
    rows: [70],
    group: 'Regex',
    method: 'regex_word_char',
    mutations: ['PredefinedCharacterClassNegation: `\\w` -> `\\W`'],
  },
  {
    rows: [71],
    group: 'Regex',
    method: 'regex_non_word_char',
    mutations: ['PredefinedCharacterClassNegation: `\\W` -> `\\w`'],
  },
  {
    rows: [72],
    group: 'Regex',
    method: 'regex_quantifier_optional',
    mutations: ['QuantifierRemoval: `colou?r` -> `colour`'],
  },
  { rows: [73], group: 'Regex', method: 'regex_quantifier_star', mutations: ['QuantifierRemoval: `ab*c` -> `abc`'] },
  { rows: [74], group: 'Regex', method: 'regex_quantifier_plus', mutations: ['QuantifierRemoval: `ab+c` -> `abc`'] },
  {
    rows: [75],
    group: 'Regex',
    method: 'regex_quantifier_range',
    mutations: ['QuantifierRemoval: `ab{1,3}c` -> `abc`'],
  },
  { rows: [76], group: 'Regex', method: 'regex_quantifier_lazy', mutations: ['QuantifierRemoval: `ab+?c` -> `abc`'] },
  {
    rows: [77],
    group: 'Regex',
    method: 'regex_quantifier_possessive',
    mutations: ['QuantifierRemoval: `ab++c` -> `abc`'],
  },
  {
    rows: [78],
    group: 'Regex',
    method: 'regex_lookahead',
    mutations: ['LookaroundNegation: `foo(?=bar)` -> `foo(?!bar)`'],
  },
  {
    rows: [79],
    group: 'Regex',
    method: 'regex_negative_lookahead',
    mutations: ['LookaroundNegation: `foo(?!bar)` -> `foo(?=bar)`'],
  },
  {
    rows: [80],
    group: 'Regex',
    method: 'regex_lookbehind',
    mutations: [
      'LookaroundNegation: `(?<=EUR )\\d+` -> `(?<!EUR )\\d+`',
      'PredefinedCharacterClassNegation: `(?<=EUR )\\d+` -> `(?<=EUR )\\D+`',
      'QuantifierRemoval: `(?<=EUR )\\d+` -> `(?<=EUR )\\d`',
    ],
  },
  {
    rows: [81],
    group: 'Regex',
    method: 'regex_negative_lookbehind',
    mutations: [
      'LookaroundNegation: `(?<!EUR )\\b\\d+` -> `(?<=EUR )\\b\\d+`',
      'PredefinedCharacterClassNegation: `(?<!EUR )\\b\\d+` -> `(?<!EUR )\\b\\D+`',
      'QuantifierRemoval: `(?<!EUR )\\b\\d+` -> `(?<!EUR )\\b\\d`',
    ],
  },
  {
    rows: [82],
    group: 'Regex',
    method: 'regex_unicode_property',
    mutations: ['UnicodeCharacterClassNegation: `\\p{Lu}` -> `\\P{Lu}`'],
  },
  {
    rows: [83],
    group: 'Regex',
    method: 'regex_find_statement',
    mutations: ['PredefinedCharacterClassNegation: `\\d+` -> `\\D+`', 'QuantifierRemoval: `\\d+` -> `\\d`'],
  },
  {
    rows: [84],
    group: 'Regex',
    method: 'regex_replace_statement',
    mutations: ['PredefinedCharacterClassNegation: `\\s+` -> `\\S+`', 'QuantifierRemoval: `\\s+` -> `\\s`'],
  },
];
