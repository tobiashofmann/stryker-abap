// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { compareStrings } from '../src/compare.js';

describe('compareStrings', () => {
  it.each([
    ['a', 'b', -1],
    ['b', 'a', 1],
    ['a', 'a', 0],
    ['B', 'a', -1],
    ['Z', 'a', -1],
    ['a', 'aa', -1],
  ])('compares %s with %s as %i', (a, b, expected) => {
    expect(compareStrings(a, b)).toBe(expected);
  });
});
