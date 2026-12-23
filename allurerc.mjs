// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { defineConfig } from 'allure';

// Allure 3 report of the stryker-abap test runs (npm run reports:allure) in site-reports/allure. The trend charts
// read the history file next to it: the workflow pages.yml downloads it from the published site before generating,
// so it is published at /reports/allure-history.jsonl again.
export default defineConfig({
  name: 'stryker-abap',
  output: 'site-reports/allure',
  historyPath: 'site-reports/allure-history.jsonl',
  historyLimit: 20,
  hideLabels: ['host', 'thread', /^_/],
  plugins: {
    awesome: {
      options: {
        reportName: 'stryker-abap: Tests',
        reportLanguage: 'en',
        groupBy: ['parentSuite', 'suite', 'subSuite'],
      },
    },
  },
});
