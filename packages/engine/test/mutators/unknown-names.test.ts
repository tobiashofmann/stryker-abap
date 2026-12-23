// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { createDefaultRegistry, unknownMutatorNames } from '@abap/stryker-engine';

describe('unknownMutatorNames', () => {
  const registry = createDefaultRegistry();

  it('accepts *, groups, Group.Operator and Stryker JS mutators without an ABAP counterpart', () => {
    expect(
      unknownMutatorNames(
        {
          include: ['*', 'AbapItabRead.BinarySearchRemoval'],
          exclude: ['StringLiteral', 'EqualityOperator.LessThanBoundary', 'ArrowFunction', 'OptionalChaining'],
        },
        registry,
      ),
    ).toEqual([]);
  });

  it('names typos with a suggestion', () => {
    expect(
      unknownMutatorNames(
        { include: ['EqualityOperatr'], exclude: ['stringliteral', 'AbapSubrc.Nothing', 'Xyz'] },
        registry,
      ),
    ).toEqual([
      'abap.mutators.include: unknown mutator "EqualityOperatr"; did you mean "EqualityOperator"?',
      'abap.mutators.exclude: unknown mutator "stringliteral"; did you mean "StringLiteral"?',
      'abap.mutators.exclude: unknown mutator "AbapSubrc.Nothing"',
      'abap.mutators.exclude: unknown mutator "Xyz"',
    ]);
  });
});
