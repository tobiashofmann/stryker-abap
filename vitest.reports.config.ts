// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { defineConfig, mergeConfig } from 'vitest/config';
import unit from './vitest.config.ts';
import e2e from './vitest.e2e.config.ts';

// Quality reports of stryker-abap itself (npm run reports, workflow pages.yml): the unit tests, or with
// REPORT_SUITE=e2e the end-to-end tests, plus Allure results in allure-results/ and, with --coverage, an HTML and LCOV
// coverage report in site-reports/coverage/. npm test, test:e2e and the Stryker dogfooding run do not load this config.
const suite = process.env.REPORT_SUITE === 'e2e' ? e2e : unit;

export default mergeConfig(
  suite,
  defineConfig({
    test: {
      reporters: ['default', ['allure-vitest/reporter', { resultsDir: 'allure-results' }]],
      // reportOnFailure: pages.yml publishes the reports also when a test fails.
      coverage: {
        reporter: ['text-summary', 'html', 'lcov'],
        reportsDirectory: 'site-reports/coverage',
        reportOnFailure: true,
      },
    },
  }),
);
