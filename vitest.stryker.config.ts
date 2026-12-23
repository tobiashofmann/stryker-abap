// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config';

// For the dogfooding run (stryker.config.mjs): the same tests without those that would run for almost every
// engine mutant and take seconds each: the fixture-wide syntax checks per mutation (10-20 s) and the builds with the transpiler.
// package-metadata reads the first line of every source file, which Stryker changes in its copy.
export default mergeConfig(
  base,
  defineConfig({
    test: {
      exclude: [
        '**/node_modules/**',
        'packages/engine/test/mutators/validity.test.ts',
        'packages/engine/test/schemata/fixture-schemata.test.ts',
        'packages/engine/test/schemata/assembled-check-fixture.test.ts',
        'packages/pipeline/test/broken-objects.test.ts',
        'packages/cli/test/package-metadata.test.ts',
      ],
    },
  }),
);
