// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { AbapReporter, type AbapReport } from './abap-reporter.js';
import { detectCiContext } from './ci-context.js';

/** Environment variable with the API key of the Stryker dashboard, as Stryker's `dashboard` reporter uses it. */
export const DASHBOARD_API_KEY = 'STRYKER_DASHBOARD_API_KEY';

/**
 * `abap-dashboard`: uploads the ABAP report to the Stryker dashboard with Stryker's `dashboard` options (`project`,
 * `version`, `module`, `baseUrl`, `reportType`) and the API key from `STRYKER_DASHBOARD_API_KEY`. Without
 * `dashboard.project` or `dashboard.version` it takes them from the CI server (GitHub Actions, CircleCI, Travis CI as
 * Stryker does, plus GitLab CI); without both it uploads nothing.
 */
export class AbapDashboardReporter extends AbapReporter {
  protected async report({ report, metrics }: AbapReport): Promise<void> {
    const { module, baseUrl, reportType } = this.options.dashboard;
    const ci = detectCiContext();
    const project = this.options.dashboard.project ?? ci?.project;
    const version = this.options.dashboard.version ?? ci?.version;
    if (project === undefined || version === undefined) {
      this.log.info(
        'The ABAP report was not sent to the dashboard: dashboard.project and dashboard.version are needed ' +
          `and were ${ci === undefined ? 'not set; no CI server detected' : `not found on ${ci.provider}`}.`,
      );
      return;
    }
    const url = `${baseUrl}/${project}/${encodeURIComponent(version)}${
      module === undefined ? '' : `?module=${encodeURIComponent(module)}`
    }`;
    const body = JSON.stringify(
      // ReportType is a const enum; its value for a full report is 'full'
      String(reportType) === 'full' ? report : { mutationScore: metrics.systemUnderTestMetrics.metrics.mutationScore },
    );
    const apiKey = process.env[DASHBOARD_API_KEY];
    this.log.info(`PUT ABAP report to ${url} (~${body.length} bytes)`);
    const response = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...(apiKey === undefined ? {} : { 'X-Api-Key': apiKey }) },
      body,
    });
    if (!response.ok) {
      const hint =
        response.status === 401 ? `; is the API key in ${DASHBOARD_API_KEY} correct?` : `: ${await response.text()}`;
      throw new Error(`PUT ${url} failed with HTTP ${response.status}${hint}`);
    }
    const { href } = (await response.json()) as { href?: string };
    this.log.info(`ABAP report available at: ${href ?? url}`);
  }
}
