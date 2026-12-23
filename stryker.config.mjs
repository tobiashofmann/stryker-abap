// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

// Mutation testing of our own TypeScript.
// Target: mutation score >= 70 % for @abap/stryker-engine.
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vitest.stryker.config.ts' },
  coverageAnalysis: 'perTest',
  mutate: ['packages/engine/src/**/*.ts'],
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/engine.html' },
  thresholds: { high: 85, low: 70, break: 70 },
  ignorePatterns: ['reports', 'coverage', '**/.stryker-abap'],
};
