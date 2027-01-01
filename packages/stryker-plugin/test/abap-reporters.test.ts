// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { schema } from '@stryker-mutator/api/core';
import type { Logger } from '@stryker-mutator/api/logging';
import { calculateMutationTestMetrics } from 'mutation-testing-metrics';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAPPING_FILE,
  MAPPING_VERSION,
  TEST_LIST_FILE,
  TEST_LIST_VERSION,
  type MutantMapping,
  type TestList,
} from '@abap/stryker-engine';
import {
  AbapClearTextReporter,
  AbapDashboardReporter,
  AbapHtmlReporter,
  AbapJsonReporter,
  DASHBOARD_API_KEY,
  DEFAULT_HTML_FILE,
  DEFAULT_JSON_FILE,
  REPORTER_NAMES,
  abapReportOf,
  scoreTable,
  scriptJson,
  sourceChange,
  type AbapReporterStrykerOptions,
} from '@abap/stryker-plugin';

const SOURCE = [
  'CLASS zcl_x IMPLEMENTATION.',
  '  METHOD run.',
  "    IF a > b. \" </script><script>alert('x')</script>",
  '      rv = 1.',
  '    ENDIF.',
  '  ENDMETHOD.',
  'ENDCLASS.',
  '',
].join('\n');

const mapping: MutantMapping = {
  version: MAPPING_VERSION,
  mutants: [
    {
      id: 'aaaaaaaaaaaa',
      file: 'src/zcl_x.clas.abap',
      objectType: 'CLAS',
      objectName: 'ZCL_X',
      codeUnit: 'ZCL_X=>RUN',
      mutatorName: 'EqualityOperator',
      operator: 'GreaterThanBoundary',
      scope: 'block',
      range: { start: { line: 3, column: 10 }, end: { line: 3, column: 11 } },
      statementRange: { start: { line: 3, column: 5 }, end: { line: 3, column: 16 } },
      original: '>',
      replacement: '>=',
      js: { file: 'output/project/zcl_x.clas.mjs', line: 4, column: 8 },
    },
    {
      id: 'bbbbbbbbbbbb',
      file: 'src/zcl_x.clas.abap',
      objectType: 'CLAS',
      objectName: 'ZCL_X',
      codeUnit: 'ZCL_X=>RUN',
      mutatorName: 'StatementRemoval',
      operator: 'AssignmentRemoval',
      scope: 'statement',
      range: { start: { line: 4, column: 7 }, end: { line: 4, column: 14 } },
      statementRange: { start: { line: 4, column: 5 }, end: { line: 4, column: 16 } },
      original: 'rv = 1.',
      replacement: '',
      js: { file: 'output/project/zcl_x.clas.mjs', line: 6, column: 8 },
    },
  ],
  compileErrors: [],
  ignored: [],
};

const testList: TestList = { version: TEST_LIST_VERSION, classes: [] };

const location = (line: number): schema.Location => ({ start: { line, column: 9 }, end: { line, column: 13 } });

let project: string;
const info = vi.fn();
const log = { info, debug: vi.fn() } as unknown as Logger;

function report(): schema.MutationTestResult {
  return {
    schemaVersion: '1.0',
    thresholds: { high: 80, low: 60 },
    projectRoot: project,
    files: {
      '.stryker-abap/output/project/zcl_x.clas.mjs': {
        language: 'javascript',
        source: '',
        mutants: [
          { id: '1', mutatorName: 'BooleanLiteral', location: location(4), status: 'Killed', killedBy: ['0'] },
          { id: '2', mutatorName: 'BooleanLiteral', location: location(6), status: 'Survived', coveredBy: ['0'] },
        ],
      },
    },
  };
}

function options(extra: Partial<AbapReporterStrykerOptions> = {}): AbapReporterStrykerOptions {
  return {
    clearTextReporter: { reportMutants: true, reportScoreTable: true },
    dashboard: { baseUrl: 'http://localhost', reportType: 'full' },
    ...extra,
  } as unknown as AbapReporterStrykerOptions;
}

beforeAll(() => {
  project = mkdtempSync(path.join(tmpdir(), 'abap-reporters-'));
  mkdirSync(path.join(project, '.stryker-abap'));
  mkdirSync(path.join(project, 'src'));
  writeFileSync(path.join(project, '.stryker-abap', MAPPING_FILE), JSON.stringify(mapping));
  writeFileSync(path.join(project, '.stryker-abap', TEST_LIST_FILE), JSON.stringify(testList));
  writeFileSync(path.join(project, 'src', 'zcl_x.clas.abap'), SOURCE);
});
afterAll(() => rmSync(project, { recursive: true, force: true }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('abap-* reporters', () => {
  it('have these plugin names', () => {
    expect(REPORTER_NAMES).toEqual({
      json: 'abap-json',
      html: 'abap-html',
      clearText: 'abap-clear-text',
      dashboard: 'abap-dashboard',
    });
  });

  it('remap the same Stryker report only once', async () => {
    const stryker = report();
    const first = abapReportOf(stryker, options());
    expect(abapReportOf(stryker, options())).toBe(first);
    expect(abapReportOf(report(), options())).not.toBe(first);
    expect((await first).metrics.systemUnderTestMetrics.metrics.mutationScore).toBe(50);
  });

  it('read the mapping from abapUnit.outDir', async () => {
    const other = path.join(project, 'other-out');
    mkdirSync(other, { recursive: true });
    writeFileSync(path.join(other, MAPPING_FILE), JSON.stringify({ ...mapping, mutants: [] }));
    writeFileSync(path.join(other, TEST_LIST_FILE), JSON.stringify(testList));
    await expect(abapReportOf(report(), options({ abapUnit: { outDir: 'other-out' } }))).rejects.toThrow(
      '2 results without a switch point',
    );
  });

  it('abap-json writes the ABAP report to abapJsonReporter.fileName', async () => {
    const fileName = path.join(project, 'out', 'abap.json');
    const reporter = new AbapJsonReporter(options({ abapJsonReporter: { fileName } }), log);
    reporter.onMutationTestReportReady(report());
    await reporter.wrapUp();
    const written = JSON.parse(readFileSync(fileName, 'utf8')) as schema.MutationTestResult;
    expect(Object.keys(written.files)).toEqual(['src/zcl_x.clas.abap']);
    expect(written.files['src/zcl_x.clas.abap']?.mutants.map((m) => [m.id, m.status])).toEqual([
      ['aaaaaaaaaaaa', 'Killed'],
      ['bbbbbbbbbbbb', 'Survived'],
    ]);
    expect(info).toHaveBeenCalledWith(expect.stringContaining('abap.json'));
  });

  it('abap-json and abap-html default to the file names of the Stryker json and html reporters', () => {
    expect(DEFAULT_JSON_FILE).toBe('reports/mutation/mutation.json');
    expect(DEFAULT_HTML_FILE).toBe('reports/mutation/mutation.html');
  });

  it('abap-html writes one HTML file with mutation-testing-elements and the escaped report', async () => {
    const fileName = path.join(project, 'out', 'abap.html');
    const reporter = new AbapHtmlReporter(options({ abapHtmlReporter: { fileName } }), log);
    reporter.onMutationTestReportReady(report());
    await reporter.wrapUp();
    const html = readFileSync(fileName, 'utf8');
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain('<mutation-test-report-app titlePostfix="stryker-abap">');
    expect(html).toContain('customElements.define');
    // First what is to do, then the mutator overview, then the component
    const parts = ['<section id="todo-list">', '<details id="mutator-summary">', '<mutation-test-report-app title'];
    const positions = parts.map((part) => html.indexOf(part));
    expect(positions[0]).toBeGreaterThan(0);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(html).toContain('ZCL_X=&gt;RUN, line 4');
    expect(html).toContain('"aaaaaaaaaaaa"');
    // The ABAP comment with </script> must not end the script
    expect(html).not.toContain("</script><script>alert('x')");
    expect(html).toContain("\\u003c/script>\\u003cscript>alert('x')");
  });

  it('scriptJson escapes every < and stays valid JSON', () => {
    const value = { s: '</script><!--' };
    expect(scriptJson(value)).toBe('{"s":"\\u003c/script>\\u003c!--"}');
    expect(JSON.parse(scriptJson(value))).toEqual(value);
  });

  it('abap-clear-text lists the undetected mutants with source lines and a score table', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const reporter = new AbapClearTextReporter(options(), log);
    reporter.onMutationTestReportReady(report());
    await reporter.wrapUp();
    const output = write.mock.calls.map((c) => String(c[0])).join('');
    expect(output).toContain(
      [
        '[Survived] StatementRemoval.AssignmentRemoval in ZCL_X=>RUN (bbbbbbbbbbbb)',
        'src/zcl_x.clas.abap:4:7',
        '-         rv = 1.',
        '+',
      ].join('\n'),
    );
    expect(output).not.toContain('[Killed]');
    expect(output).toMatch(/All files\s+\|\s+50\.00 \|\s+50\.00 \|\s+1 \|\s+0 \|\s+1 \|\s+0 \|\s+0/);
    expect(output).toMatch(/src\/zcl_x\.clas\.abap\s+\|\s+50\.00/);
  });

  it('abap-clear-text prints a score table per mutator, unless abapClearTextReporter switches it off', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const output = async (extra: Partial<AbapReporterStrykerOptions>): Promise<string> => {
      write.mockClear();
      const reporter = new AbapClearTextReporter(options(extra), log);
      reporter.onMutationTestReportReady(report());
      await reporter.wrapUp();
      return write.mock.calls.map((c) => String(c[0])).join('');
    };
    const withTable = await output({});
    expect(withTable).toMatch(/Mutator\s+\| % score/);
    expect(withTable).toMatch(/\nEqualityOperator\s+\|\s+100\.00 \|\s+1 \|/);
    expect(withTable).toMatch(/\n {2}GreaterThanBoundary\s+\|\s+100\.00/);
    expect(withTable).toMatch(/\nStatementRemoval\s+\|\s+0\.00 \|\s+0 \|\s+0 \|\s+1 \|/);
    const without = await output({ abapClearTextReporter: { reportMutatorTable: false } });
    expect(without).not.toContain('Mutator ');
    expect(without).toContain('All files');
  });

  it('abap-clear-text leaves out what clearTextReporter switches off', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const reporter = new AbapClearTextReporter(
      options({ clearTextReporter: { reportMutants: false, reportScoreTable: true } as never }),
      log,
    );
    reporter.onMutationTestReportReady(report());
    await reporter.wrapUp();
    const output = write.mock.calls.map((c) => String(c[0])).join('');
    expect(output).not.toContain('[Survived]');
    expect(output).toContain('All files');
  });

  it('sourceChange shows the lines of a mutant before and after', () => {
    const mutant = (start: [number, number], end: [number, number], replacement: string): schema.MutantResult => ({
      id: 'x',
      mutatorName: 'M',
      status: 'Survived',
      replacement,
      location: { start: { line: start[0], column: start[1] }, end: { line: end[0], column: end[1] } },
    });
    expect(sourceChange(SOURCE, mutant([3, 10], [3, 11], '>='))).toEqual([
      ["    IF a > b. \" </script><script>alert('x')</script>"],
      ["    IF a >= b. \" </script><script>alert('x')</script>"],
    ]);
    expect(sourceChange(SOURCE, mutant([3, 5], [5, 11], ''))).toEqual([
      ["    IF a > b. \" </script><script>alert('x')</script>", '      rv = 1.', '    ENDIF.'],
      [''],
    ]);
    expect(sourceChange('a\r\nb = 1.\r\n', mutant([2, 5], [2, 6], '2'))).toEqual([['b = 1.'], ['b = 2.']]);
  });

  it('scoreTable shows n/a without valid mutants', () => {
    const empty = { schemaVersion: '1.0', thresholds: { high: 80, low: 60 }, files: {} };
    expect(scoreTable(empty, calculateMutationTestMetrics(empty).systemUnderTestMetrics.metrics)).toMatch(
      /All files \|\s+n\/a \|\s+n\/a/,
    );
  });

  it('fail in wrapUp when the report does not match the mapping: exit code 1, no stale report', async () => {
    const fileName = path.join(project, 'x.json');
    writeFileSync(fileName, '{"stale": true}');
    const reporter = new AbapJsonReporter(options({ abapJsonReporter: { fileName } }), log);
    const exitCode = process.exitCode;
    try {
      reporter.onDryRunCompleted();
      expect(existsSync(fileName)).toBe(false);
      const broken = report();
      broken.files['.stryker-abap/output/project/zcl_x.clas.mjs']!.mutants.pop();
      reporter.onMutationTestReportReady(broken);
      await expect(reporter.wrapUp()).rejects.toThrow('1 switch points without a result');
      expect(existsSync(fileName)).toBe(false);
      expect(process.exitCode).toBe(1);
    } finally {
      process.exitCode = exitCode;
    }
  });

  it('leaves no unhandled rejection when Stryker calls wrapUp later, as with incremental', async () => {
    const unhandled: unknown[] = [];
    const listener = (reason: unknown) => unhandled.push(reason);
    const others = process.listeners('unhandledRejection');
    const exitCode = process.exitCode;
    process.removeAllListeners('unhandledRejection').on('unhandledRejection', listener);
    try {
      const fileName = path.join(project, 'late.json');
      const reporter = new AbapJsonReporter(options({ abapJsonReporter: { fileName } }), log);
      const broken = report();
      broken.files['.stryker-abap/output/project/zcl_x.clas.mjs']!.mutants.pop();
      reporter.onMutationTestReportReady(broken);
      await abapReportOf(broken, options()).catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(unhandled).toEqual([]);
      await expect(reporter.wrapUp()).rejects.toThrow('1 switch points without a result');
      expect(process.exitCode).toBe(1);
    } finally {
      process.exitCode = exitCode;
      process.off('unhandledRejection', listener);
      others.forEach((other) => process.on('unhandledRejection', other));
    }
  });

  it('removes the HTML report of the last run at the start of the mutation tests', () => {
    const fileName = path.join(project, 'old.html');
    writeFileSync(fileName, '<html></html>');
    new AbapHtmlReporter(options({ abapHtmlReporter: { fileName } }), log).onDryRunCompleted();
    expect(existsSync(fileName)).toBe(false);
  });

  it('wrapUp without a report does nothing', async () => {
    await expect(new AbapJsonReporter(options(), log).wrapUp()).resolves.toBeUndefined();
  });
});

describe('abap-dashboard', () => {
  let server: Server;
  let baseUrl: string;
  const requests: { method?: string; url?: string; headers: IncomingMessage['headers']; body: string }[] = [];
  let status = 200;

  beforeAll(async () => {
    server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk: Buffer) => (body += chunk.toString()));
      req.on('end', () => {
        requests.push({ method: req.method, url: req.url, headers: req.headers, body });
        res.statusCode = status;
        res.end(status === 200 ? JSON.stringify({ href: 'https://dashboard/report' }) : 'nope');
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/reports`;
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));
  // The tests may run on a CI server: hide it, except where a test sets one
  const CI_VARIABLES = ['HAS_JOSH_K_SEAL_OF_APPROVAL', 'CIRCLECI', 'GITHUB_ACTION', 'GITLAB_CI'];
  beforeEach(() => {
    for (const name of CI_VARIABLES) {
      vi.stubEnv(name, '');
    }
  });
  afterEach(() => {
    requests.length = 0;
    status = 200;
  });

  const dashboard = (extra: Record<string, unknown>): AbapReporterStrykerOptions =>
    options({ dashboard: { baseUrl, reportType: 'full', ...extra } as never });

  it('PUTs the full ABAP report with the API key', async () => {
    vi.stubEnv(DASHBOARD_API_KEY, 'secret');
    const reporter = new AbapDashboardReporter(
      dashboard({ project: 'github.com/org/repo', version: 'feat/x', module: 'core' }),
      log,
    );
    reporter.onMutationTestReportReady(report());
    await reporter.wrapUp();
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ method: 'PUT', url: '/api/reports/github.com/org/repo/feat%2Fx?module=core' });
    expect(requests[0]?.headers['x-api-key']).toBe('secret');
    expect(requests[0]?.headers['content-type']).toBe('application/json');
    const body = JSON.parse(requests[0]!.body) as schema.MutationTestResult;
    expect(Object.keys(body.files)).toEqual(['src/zcl_x.clas.abap']);
    expect(info).toHaveBeenCalledWith('ABAP report available at: https://dashboard/report');
  });

  it('sends only the score for reportType mutationScore, without module and key', async () => {
    vi.stubEnv(DASHBOARD_API_KEY, undefined);
    const reporter = new AbapDashboardReporter(
      dashboard({ project: 'p', version: '1', reportType: 'mutationScore' }),
      log,
    );
    reporter.onMutationTestReportReady(report());
    await reporter.wrapUp();
    expect(requests[0]?.url).toBe('/api/reports/p/1');
    expect(requests[0]?.headers['x-api-key']).toBeUndefined();
    expect(JSON.parse(requests[0]!.body)).toEqual({ mutationScore: 50 });
  });

  it('uploads nothing without project and version outside a CI server', async () => {
    const reporter = new AbapDashboardReporter(dashboard({ project: 'p' }), log);
    reporter.onMutationTestReportReady(report());
    await reporter.wrapUp();
    expect(requests).toHaveLength(0);
    expect(info).toHaveBeenCalledWith(
      'The ABAP report was not sent to the dashboard: dashboard.project and dashboard.version are needed and were ' +
        'not set; no CI server detected.',
    );
  });

  it('takes project and version from the CI server, the config first', async () => {
    vi.stubEnv('GITLAB_CI', 'true');
    vi.stubEnv('CI_SERVER_HOST', 'gitlab.com');
    vi.stubEnv('CI_PROJECT_PATH', 'group/repo');
    vi.stubEnv('CI_COMMIT_BRANCH', 'main');
    const detected = new AbapDashboardReporter(dashboard({}), log);
    detected.onMutationTestReportReady(report());
    await detected.wrapUp();
    const configured = new AbapDashboardReporter(dashboard({ version: 'v9' }), log);
    configured.onMutationTestReportReady(report());
    await configured.wrapUp();
    expect(requests.map((r) => r.url)).toEqual([
      '/api/reports/gitlab.com/group/repo/main',
      '/api/reports/gitlab.com/group/repo/v9',
    ]);
  });

  it('says which CI server lacked project or version', async () => {
    vi.stubEnv('GITHUB_ACTION', 'run');
    vi.stubEnv('GITHUB_REPOSITORY', '');
    vi.stubEnv('GITHUB_REF', '');
    const reporter = new AbapDashboardReporter(dashboard({}), log);
    reporter.onMutationTestReportReady(report());
    await reporter.wrapUp();
    expect(requests).toHaveLength(0);
    expect(info).toHaveBeenCalledWith(expect.stringContaining('were not found on GitHub Actions.'));
  });

  it('fails with the HTTP status, with a hint for 401', async () => {
    status = 401;
    const unauthorized = new AbapDashboardReporter(dashboard({ project: 'p', version: '1' }), log);
    unauthorized.onMutationTestReportReady(report());
    await expect(unauthorized.wrapUp()).rejects.toThrow(`failed with HTTP 401; is the API key in ${DASHBOARD_API_KEY}`);
    status = 500;
    const failing = new AbapDashboardReporter(dashboard({ project: 'p', version: '1' }), log);
    failing.onMutationTestReportReady(report());
    await expect(failing.wrapUp()).rejects.toThrow('failed with HTTP 500: nope');
  });
});
