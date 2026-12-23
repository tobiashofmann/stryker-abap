// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { MappedMutant } from '@abap/stryker-engine';
import type { schema } from '@stryker-mutator/api/core';
import { AbapReporter, DEFAULT_HTML_FILE, type AbapReport } from './abap-reporter.js';
import { commonFolders, filterReport, mutantsInView, summarize, summaryData, viewOf } from './mutator-summary.js';
import { TODO_CSS, todoListHtml } from './todo-list.js';

/**
 * `abap-html`: one HTML file with mutation-testing-elements and the ABAP report, file `abapHtmlReporter.fileName`.
 * It starts with what the developer has to do ({@link todoListHtml}). Then a table counts the mutants per mutator group
 * and operator (mutation-testing-elements only sums up per file); a click on a count filters the report to these
 * mutants. Both follow the folder or file the report shows. The report itself is built like that of Stryker's `html`
 * reporter; ABAP is shown without syntax highlighting.
 */
export class AbapHtmlReporter extends AbapReporter {
  protected override outputFile(): string {
    return path.resolve(this.options.abapHtmlReporter?.fileName ?? DEFAULT_HTML_FILE);
  }

  protected async report({ report, mutants }: AbapReport): Promise<void> {
    const file = this.outputFile();
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, await reportHtml(report, mutants));
    this.log.info(`ABAP report (HTML): ${pathToFileURL(file).href}`);
  }
}

export async function reportHtml(
  report: schema.MutationTestResult,
  mutants?: ReadonlyMap<string, MappedMutant>,
): Promise<string> {
  const script = await readFile(
    createRequire(import.meta.url).resolve('mutation-testing-elements/dist/mutation-test-elements.js'),
    'utf8',
  );
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>ABAP mutation testing report</title>
  <style>
${TODO_CSS}${SUMMARY_CSS}
  </style>
  <script>
${script}
  </script>
</head>
<body>
${todoListHtml(report, mutants)}
${mutatorSummaryHtml(report)}
  <p id="report-hint">All mutants in detail. In the tab "Tests", a test that is only "covering" is not useless: Stryker stops at the first test that notices a change.</p>
  <mutation-test-report-app titlePostfix="stryker-abap">
    Your browser does not support custom elements. Please use a current browser.
  </mutation-test-report-app>
  <script>
    const app = document.querySelector('mutation-test-report-app');
    app.report = ${scriptJson(report)};
    function updateTheme() {
      document.body.style.backgroundColor = app.themeBackgroundColor;
      document.body.dataset.theme =
        app.theme ?? (window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ? 'dark' : 'light');
    }
    app.addEventListener('theme-changed', updateTheme);
    updateTheme();
  </script>
</body>
</html>
`;
}

/** JSON inside a `<script>`: every `<` escaped, so ABAP source with `</script>` cannot end the script. */
export function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/**
 * The overview per mutator above the report: a table filled in the browser from the mutants of the report
 * ({@link summaryData}), for the folder, file or test file that mutation-testing-elements shows (its URL hash). The
 * counting functions are the ones of the console table, written into the page as they are.
 */
export function mutatorSummaryHtml(report: schema.MutationTestResult): string {
  const data = summaryData(report);
  if (data.mutants.length === 0) {
    return '';
  }
  return `<details id="mutator-summary">
  <summary>Mutators</summary>
  <p class="hint">Click a group to show its operators, a column header to sort, a count to filter the report below.</p>
  <table>
    <thead><tr>${COLUMNS.map((c) => `<th scope="col" data-col="${c.key}" title="${c.title}">${c.label}</th>`).join('')}</tr></thead>
  </table>
</details>
<p id="mutator-filter" hidden></p>
<script>
    const SUMMARY_DATA = ${scriptJson(data)};
    const SUMMARY_COLUMNS = ${scriptJson(COLUMNS)};
    ${viewOf.toString()}
    ${mutantsInView.toString()}
    ${summarize.toString()}
    ${filterReport.toString()}
    ${commonFolders.toString()}
${SUMMARY_SCRIPT}
</script>`;
}

/** Columns of the mutator table; `statuses` are the mutant statuses a click on a count lists. */
const COLUMNS = [
  { key: 'name', label: 'Mutator', title: 'Group and operator, as in abap.mutators' },
  { key: 'score', label: 'Score', title: 'Detected / valid mutants, in percent' },
  { key: 'killed', label: 'Killed', title: 'Killed by a test', statuses: ['Killed'] },
  { key: 'timeout', label: 'Timeout', title: 'Test run timed out (counts as detected)', statuses: ['Timeout'] },
  { key: 'survived', label: 'Survived', title: 'All covering tests passed', statuses: ['Survived'] },
  { key: 'noCoverage', label: 'No coverage', title: 'No test runs the mutated code', statuses: ['NoCoverage'] },
  {
    key: 'errors',
    label: 'Errors',
    title: 'Runtime and compile errors (not counted in the score)',
    statuses: ['RuntimeError', 'CompileError'],
  },
  {
    key: 'ignored',
    label: 'Ignored',
    title: 'Stryker disable comments (not counted in the score)',
    statuses: ['Ignored'],
  },
  { key: 'total', label: 'Total', title: 'All mutants' },
] as const;

const SUMMARY_CSS = `
#mutator-summary, #mutator-filter, #report-hint { font-family: system-ui, sans-serif; font-size: 14px; margin: 16px 38px; color: #212529; }
[data-theme='dark'] :is(#mutator-summary, #mutator-filter, #report-hint) { color: #e5e7eb; }
#mutator-summary summary { cursor: pointer; font-size: 18px; font-weight: 600; }
#mutator-summary .hint { margin: 4px 0 8px; opacity: 0.7; }
#mutator-summary table { border-collapse: collapse; }
#mutator-summary th, #mutator-summary td { padding: 3px 10px; text-align: right; border-bottom: 1px solid rgba(128, 128, 128, 0.25); }
#mutator-summary th[scope='row'], #mutator-summary thead th:first-child { text-align: left; font-weight: normal; }
#mutator-summary thead th { cursor: pointer; user-select: none; white-space: nowrap; font-weight: 600; }
#mutator-summary thead th[aria-sort='ascending']::after { content: ' \\25B2'; }
#mutator-summary thead th[aria-sort='descending']::after { content: ' \\25BC'; }
#mutator-summary tr.group th, #mutator-summary tr.group td { font-weight: 600; }
#mutator-summary tr.operator th { padding-left: 32px; }
#mutator-summary button { all: unset; cursor: pointer; }
#mutator-summary button.toggle::before { content: '\\25B8  '; }
#mutator-summary button.toggle[aria-expanded='true']::before { content: '\\25BE  '; }
#mutator-summary button.count { text-decoration: underline dotted; }
#mutator-summary button.count:hover, #mutator-summary button.count[aria-pressed='true'] { text-decoration: underline solid; }
#mutator-filter { padding: 6px 10px; border-left: 4px solid #0969da; background: rgba(9, 105, 218, 0.08); }
#mutator-filter button { all: unset; cursor: pointer; }
#mutator-filter button.close { margin-left: 12px; text-decoration: underline; }
#mutator-summary td.selected { outline: 2px solid #0969da; outline-offset: -2px; }
#mutator-summary td.score.high { color: #1a7f37; }
#mutator-summary td.score.mid { color: #9a6700; }
#mutator-summary td.score.low { color: #cf222e; }
[data-theme='dark'] #mutator-summary td.score.high { color: #3fb950; }
[data-theme='dark'] #mutator-summary td.score.mid { color: #d29922; }
[data-theme='dark'] #mutator-summary td.score.low { color: #f85149; }
`;

/**
 * Table, sorting, expanding, the view of the report and the list of mutants of a count. Uses `viewOf`,
 * `mutantsInView` and `summarize` (written into the page before it).
 */
const SUMMARY_SCRIPT = `
    (() => {
      const root = document.getElementById('mutator-summary');
      const table = root.querySelector('table');
      const state = { sort: undefined, descending: false, expanded: new Set(), filter: undefined };
      const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      const groupOf = (name) => (name.includes('.') ? name.slice(0, name.indexOf('.')) : name);
      const value = (m, key) =>
        key === 'name' ? m.name
        : key === 'score' ? (Number.isNaN(m.mutationScore) ? -1 : m.mutationScore)
        : key === 'errors' ? m.runtimeErrors + m.compileErrors
        : m[key];
      const { high, low } = SUMMARY_DATA.thresholds;
      const scoreCell = (m) => {
        const s = m.mutationScore;
        const level = Number.isNaN(s) ? 'na' : s >= high ? 'high' : s >= low ? 'mid' : 'low';
        return '<td class="score ' + level + '">' + (Number.isNaN(s) ? 'n/a' : s.toFixed(2)) + '</td>';
      };
      const isSelected = (name, key) => state.filter !== undefined && state.filter.mutator === name && state.filter.key === key;
      const countCell = (m, key) => {
        const n = value(m, key);
        if (n === 0) return '<td>0</td>';
        const selected = isSelected(m.name, key);
        return '<td' + (selected ? ' class="selected"' : '') + '><button type="button" class="count" aria-pressed="' + selected +
          '" data-mutator="' + esc(m.name) + '" data-key="' + key + '">' + n + '</button></td>';
      };
      const row = (kind, label, m) =>
        '<tr class="' + kind + '"><th scope="row">' + label + '</th>' + scoreCell(m) +
        SUMMARY_COLUMNS.slice(2).map((c) => countCell(m, c.key)).join('') + '</tr>';
      const compare = (a, b) => {
        if (state.sort === undefined) return 0;
        const x = value(a, state.sort), y = value(b, state.sort);
        const order = x < y ? -1 : x > y ? 1 : 0;
        return state.descending ? -order : order;
      };
      // The report element follows this script in the page
      const reportApp = () => document.querySelector('mutation-test-report-app');
      const banner = document.getElementById('mutator-filter');
      let shownView;
      // The full report while a filter is on, and the folders the filtered report leaves out of its paths in addition
      let full;
      let hidden = { mutant: [], test: [] };
      // A filter keeps the scroll position, even if it leaves the file
      let filtering = false;
      const filesOf = (report, view) => Object.keys((view === 'test' ? report.testFiles : report.files) ?? {});
      const pathOf = (view, path) => (path.length === 0 ? path : [...(hidden[view] ?? []), ...path]);
      const hashOf = (view, path) => '#' + [view, ...path].map(encodeURIComponent).join('/');

      function render() {
        const { view, path: shown } = viewOf(window.location.hash);
        const path = pathOf(view, shown);
        // Everything above the report is about the folder or file it shows
        const current = JSON.stringify([view, path]);
        if (current !== shownView) {
          root.open = path.length > 0;
          showTodo(view, path, shownView !== undefined && !filtering);
          shownView = current;
        }
        filtering = false;
        const mutants = mutantsInView(SUMMARY_DATA, view, path);
        const groups = summarize(mutants).sort((a, b) => compare(a.group, b.group));
        const operators = groups.reduce((n, g) => n + g.operators.length, 0);
        const where = path.length === 0 ? '' : (view === 'test' ? ' covered by the tests in ' : ' in ') + path.join('/');
        root.querySelector('summary').textContent =
          'Mutators: ' + groups.length + ' groups, ' + operators + ' operators' + where;
        for (const body of [...table.tBodies]) body.remove();
        table.insertAdjacentHTML('beforeend', groups.map(({ group, operators }) => {
          const open = state.expanded.has(group.name);
          const toggle = '<button type="button" class="toggle" aria-expanded="' + open + '" data-group="' + esc(group.name) + '">' +
            esc(group.name) + '</button>';
          const rows = open
            ? [...operators].sort(compare).map((o) => row('operator', esc(o.name.slice(group.name.length + 1) || o.name), o))
            : [];
          return '<tbody>' + row('group', toggle, group) + rows.join('') + '</tbody>';
        }).join(''));
        renderBanner();
        scheduleSync();
      }

      function renderBanner() {
        const filter = state.filter;
        banner.hidden = filter === undefined;
        if (filter === undefined) {
          banner.innerHTML = '';
          return;
        }
        const report = reportApp().report;
        const files = Object.values(report.files);
        const count = files.reduce((n, f) => n + f.mutants.length, 0);
        const tests = Object.values(report.testFiles ?? {}).reduce((n, f) => n + f.tests.length, 0);
        const column = SUMMARY_COLUMNS.find((c) => c.key === filter.key);
        banner.innerHTML = 'Report below filtered: <strong>' + esc(filter.mutator) + ', ' + esc(column.label) + '</strong>, ' +
          count + ' mutant(s) in ' + files.length + ' file(s), ' + tests + ' test(s) that cover them. <button type="button" class="close">✕ Remove filter</button>';
      }

      /**
       * The file view of mutation-testing-elements (mte-file) shows Survived, NoCoverage and Timeout and hides the other
       * statuses until their checkbox is ticked. With a filter the report holds only the chosen mutants, so all their
       * statuses are ticked; without a filter the file view gets its defaults back. mte-file is created anew for each
       * file, so this runs for a second after every navigation.
       */
      const ALL_STATES = ['Killed', 'Survived', 'NoCoverage', 'Ignored', 'Timeout', 'CompileError', 'RuntimeError', 'Pending'];
      const fileViews = (node, found = []) => {
        for (const el of node.querySelectorAll('*')) {
          if (el.localName === 'mte-file') found.push(el);
          if (el.shadowRoot) fileViews(el.shadowRoot, found);
        }
        return found;
      };
      let frames = 0;
      function syncFileView() {
        const app = reportApp();
        for (const view of app?.shadowRoot ? fileViews(app.shadowRoot) : []) {
          if (view.model === undefined || typeof view.reactivate !== 'function') continue;
          if (state.filter !== undefined) {
            const missing = view.model.mutants.some((m) => !view.selectedMutantStates.includes(m.status));
            if (missing) {
              view.selectedMutantStates = ALL_STATES;
              view.abapAllStates = true;
              view.reactivate();
            }
          } else if (view.abapAllStates) {
            view.selectedMutantStates = [];
            view.abapAllStates = false;
            view.reactivate();
          }
        }
        if (frames-- > 0) setTimeout(syncFileView, 50);
      }
      const scheduleSync = () => {
        const idle = frames <= 0;
        frames = 20;
        if (idle) setTimeout(syncFileView, 0);
      };

      /** Shows the report with the mutants of state.filter only (or all again) and stays in the folder or file. */
      function applyFilter() {
        filtering = true;
        const { view, path: shown } = viewOf(window.location.hash);
        const path = pathOf(view, shown);
        full ??= reportApp().report;
        let report = full;
        hidden = { mutant: [], test: [] };
        if (state.filter !== undefined) {
          const column = SUMMARY_COLUMNS.find((c) => c.key === state.filter.key);
          report = filterReport(full, state.filter.mutator, column.statuses);
          for (const v of ['mutant', 'test']) {
            hidden[v] = commonFolders(filesOf(report, v)).slice(commonFolders(filesOf(full, v)).length);
          }
        }
        reportApp().report = report;
        let target = path;
        if (path.length > 0) {
          const prefix = path.join('/');
          const skip = commonFolders(filesOf(full, view)).length;
          const names = filesOf(report, view).map((name) => name.split('/').filter(Boolean).slice(skip).join('/'));
          const kept = names.some((name) => name === prefix || name.startsWith(prefix + '/'));
          const own = hidden[view] ?? [];
          target = kept && own.every((part, i) => path[i] === part) ? path.slice(own.length) : [];
        }
        const hash = hashOf(view, target);
        if (window.location.hash === hash) render();
        else window.location.hash = hash;
      }

      const onClick = (event) => {
        const button = event.target.closest('button');
        if (button === null) return;
        if (button.classList.contains('toggle')) {
          const name = button.dataset.group;
          if (!state.expanded.delete(name)) state.expanded.add(name);
        } else if (button.classList.contains('count')) {
          const { mutator, key } = button.dataset;
          state.filter = isSelected(mutator, key) ? undefined : { mutator, key };
          applyFilter();
          return;
        } else if (button.classList.contains('close')) {
          state.filter = undefined;
          applyFilter();
          return;
        } else {
          return;
        }
        render();
      };
      root.addEventListener('click', onClick);
      banner.addEventListener('click', onClick);
      table.querySelectorAll('thead th').forEach((th) => {
        th.addEventListener('click', () => {
          const key = th.dataset.col;
          // Same column again: reverse. First click: names A-Z, the score worst first, counts largest first
          state.descending = state.sort === key ? !state.descending : key !== 'name' && key !== 'score';
          state.sort = key;
          table.querySelectorAll('thead th').forEach((h) => h.removeAttribute('aria-sort'));
          th.setAttribute('aria-sort', state.descending ? 'descending' : 'ascending');
          render();
        });
      });
      window.addEventListener('hashchange', render);
      window.navigation?.addEventListener('navigatesuccess', render);
      render();
    })();`;
