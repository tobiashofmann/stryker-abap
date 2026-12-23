// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { availableParallelism } from 'node:os';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MAX_VARIANT_WORKERS, variantWorkers } from '@abap/stryker-engine';

/** Any file that exists stands in for the worker script, which only exists in the build output. */
const EXISTING = new URL(import.meta.url);
const MISSING = new URL('./no-such-worker.js', import.meta.url);

describe('variantWorkers', () => {
  it('checks in this thread when the worker script is missing (engine run from its TypeScript sources)', () => {
    expect(variantWorkers(10_000, 8, MISSING)).toBe(1);
  });

  it('gives each worker at least 40 variants', () => {
    expect(variantWorkers(39, 8, EXISTING)).toBe(1);
    expect(variantWorkers(80, 8, EXISTING)).toBe(2);
    expect(variantWorkers(119, 8, EXISTING)).toBe(2);
    expect(variantWorkers(0, 8, EXISTING)).toBe(1);
  });

  it('takes the requested limit, 1 meaning this thread', () => {
    expect(variantWorkers(10_000, 6, EXISTING)).toBe(6);
    expect(variantWorkers(10_000, 1, EXISTING)).toBe(1);
  });

  it('uses one worker per CPU core, at most four, by default', () => {
    expect(DEFAULT_MAX_VARIANT_WORKERS).toBe(4);
    expect(variantWorkers(10_000, undefined, EXISTING)).toBe(Math.min(availableParallelism(), 4));
  });
});
