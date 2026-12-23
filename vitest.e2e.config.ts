// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { defineConfig } from 'vitest/config';
import base from './vitest.config.ts';

// End-to-end checks (npm run test:e2e): transpile the fixture with open-abap and run its ABAP Unit tests.
// They clone open-abap on the first run (into .stryker-abap/cache) and take about a minute, so they are not part of npm test.
// The test options are not merged with the base config: mergeConfig would append the include patterns.
export default defineConfig({
  resolve: base.resolve,
  test: {
    include: ['packages/*/e2e/**/*.e2e.test.ts'],
    testTimeout: 600_000,
    hookTimeout: 600_000,
  },
});
