// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs';
import { PluginKind, declareClassPlugin } from '@stryker-mutator/api/plugin';
import { AbapMarkersIgnorer } from './ignorer.js';
import { AbapClearTextReporter } from './reporters/abap-clear-text-reporter.js';
import { AbapDashboardReporter } from './reporters/abap-dashboard-reporter.js';
import { AbapHtmlReporter } from './reporters/abap-html-reporter.js';
import { AbapJsonReporter } from './reporters/abap-json-reporter.js';
import { AbapUnitTestRunner } from './test-runner/abap-unit-runner.js';

export { AbapMarkersIgnorer, IGNORE_REASON, switchIdOf } from './ignorer.js';
export {
  AbapUnitTestRunner,
  type AbapUnitRunnerOptions,
  type AbapUnitStrykerOptions,
} from './test-runner/abap-unit-runner.js';
export { failureMessage } from './test-runner/failure-message.js';
export {
  ABAP_LANGUAGE,
  descriptionOf,
  mutatorNameOf,
  toAbapReport,
  type AbapReportInput,
} from './reporters/abap-report.js';
export {
  AbapReporter,
  DEFAULT_HTML_FILE,
  DEFAULT_JSON_FILE,
  abapReportOf,
  type AbapReport,
  type AbapReporterStrykerOptions,
} from './reporters/abap-reporter.js';
export { AbapJsonReporter } from './reporters/abap-json-reporter.js';
export { AbapHtmlReporter, mutatorSummaryHtml, reportHtml, scriptJson } from './reporters/abap-html-reporter.js';
export {
  AbapClearTextReporter,
  mutatorTable,
  scoreTable,
  sourceChange,
  undetectedMutants,
} from './reporters/abap-clear-text-reporter.js';
export {
  commonFolders,
  filterReport,
  mutantsInView,
  mutatorSummary,
  summarize,
  summaryData,
  viewOf,
  type MutatorCounts,
  type MutatorGroupSummary,
  type SummaryData,
  type SummaryMutant,
} from './reporters/mutator-summary.js';
export {
  todoList,
  todoListHtml,
  type AcceptedPlace,
  type TodoChange,
  type TodoItem,
  type TodoList,
  type TodoObject,
} from './reporters/todo-list.js';
export { AbapDashboardReporter, DASHBOARD_API_KEY } from './reporters/abap-dashboard-reporter.js';
export { detectCiContext, type CiContext } from './reporters/ci-context.js';

/** Name of the Ignore plugin, for `ignorers` in the Stryker config. */
export const IGNORER_NAME = 'abap-markers';

/** Name of the TestRunner, for `testRunner` in the Stryker config. */
export const TEST_RUNNER_NAME = 'abap-unit';

/** Names of the reporters, for `reporters` in the Stryker config. */
export const REPORTER_NAMES = {
  json: 'abap-json',
  html: 'abap-html',
  clearText: 'abap-clear-text',
  dashboard: 'abap-dashboard',
} as const;

export const strykerPlugins = [
  declareClassPlugin(PluginKind.Ignore, IGNORER_NAME, AbapMarkersIgnorer),
  declareClassPlugin(PluginKind.TestRunner, TEST_RUNNER_NAME, AbapUnitTestRunner),
  declareClassPlugin(PluginKind.Reporter, REPORTER_NAMES.json, AbapJsonReporter),
  declareClassPlugin(PluginKind.Reporter, REPORTER_NAMES.html, AbapHtmlReporter),
  declareClassPlugin(PluginKind.Reporter, REPORTER_NAMES.clearText, AbapClearTextReporter),
  declareClassPlugin(PluginKind.Reporter, REPORTER_NAMES.dashboard, AbapDashboardReporter),
];

/** JSON schema of the options in the Stryker config, so Stryker validates them instead of warning about them. */
export const strykerValidationSchema = JSON.parse(
  readFileSync(new URL('../schema/abap-unit-options.json', import.meta.url), 'utf8'),
) as object;
