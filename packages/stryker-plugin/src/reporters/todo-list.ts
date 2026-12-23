// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { MappedMutant } from '@abap/stryker-engine';
import type { schema } from '@stryker-mutator/api/core';
import { normalizeFileNames } from 'mutation-testing-metrics';

/**
 * The first part of the HTML report: what a developer has to do. The mutants no test noticed, one entry per statement
 * (or per method without any test), by object; whatever needs no action is folded away.
 */

/** A change no test noticed. */
export interface TodoChange {
  readonly id: string;
  /** `Group.Operator` */
  readonly mutator: string;
  /** What the mutant does: old and new code, or a description where that says more */
  readonly change: { readonly from: string; readonly to: string } | string;
}

/** A place in the code to look at. */
export interface TodoItem {
  /** `noTest`: no test runs the code. `weakTest`: tests run it, but none fails when it changes. */
  readonly kind: 'noTest' | 'weakTest';
  readonly file: string;
  /** Method, form or function module, e.g. `ZCL_X=>RUN` */
  readonly codeUnit: string;
  /** Lines of the statement(s), 1-based and sorted */
  readonly lines: readonly number[];
  /** `noTest` only: no test runs any mutated statement of the code unit */
  readonly wholeUnit: boolean;
  /** Source of the statement; empty for `wholeUnit` */
  readonly source: readonly string[];
  readonly changes: readonly TodoChange[];
  /** Names of the tests that run the statement, `OBJECT: class->method` */
  readonly tests: readonly string[];
  readonly nextSteps: readonly string[];
  /** The comment that accepts the changes, without its reason; not if the statement does not start its line */
  readonly comment?: string;
}

/** An object (class, program, function group) with its result. */
export interface TodoObject {
  /** `ZCL_X` */
  readonly name: string;
  readonly items: readonly TodoItem[];
  /** Mutants a test noticed */
  readonly detected: number;
  /** Mutants that count: detected or not */
  readonly valid: number;
}

/** A place accepted with a `Stryker disable` comment. */
export interface AcceptedPlace {
  readonly file: string;
  readonly codeUnit: string;
  readonly line: number;
  readonly reason: string;
  readonly mutants: number;
}

export interface TodoList {
  /** Objects with something to do first, those with the most places first */
  readonly objects: readonly TodoObject[];
  readonly accepted: readonly AcceptedPlace[];
  /** Mutants without a result: compile and runtime errors */
  readonly errors: number;
}

/** `mutants` from `mapping.json` tells the statement of each mutant; without it, a mutant's own lines are its place. */
export function todoList(
  report: schema.MutationTestResult,
  mutants: ReadonlyMap<string, MappedMutant> = new Map(),
): TodoList {
  const testNames = new Map(
    Object.values(report.testFiles ?? {}).flatMap((f) => f.tests.map((t): [string, string] => [t.id, t.name])),
  );
  const objects = new Map<string, { name: string; items: TodoItem[]; detected: number; valid: number }>();
  const accepted: AcceptedPlace[] = [];
  let errors = 0;
  for (const [file, { source, mutants: results }] of Object.entries(report.files)) {
    const lines = source.split(/\r?\n/);
    const all = results.map((result) => {
      const mapped = mutants.get(result.id);
      return { result, place: mapped?.statementRange ?? result.location, codeUnit: mapped?.codeUnit ?? '' };
    });
    const withStatus = (...statuses: schema.MutantStatus[]) => all.filter((m) => statuses.includes(m.result.status));
    const valid = withStatus('Killed', 'Timeout', 'Survived', 'NoCoverage');
    errors += withStatus('CompileError', 'RuntimeError').length;
    const items: TodoItem[] = [];

    for (const [codeUnit, group] of Map.groupBy(withStatus('NoCoverage'), (m) => m.codeUnit)) {
      const wholeUnit = codeUnit !== '' && valid.every((m) => m.codeUnit !== codeUnit || group.includes(m));
      const places = [...Map.groupBy(group, (m) => m.place.start.line).values()].map(([first]) => first!.place);
      const statementLines = places.flatMap(({ start, end }) => range(start.line, end.line));
      items.push({
        kind: 'noTest',
        file,
        codeUnit,
        lines: [...new Set(statementLines)].sort((a, b) => a - b),
        wholeUnit,
        source: [],
        changes: group.map(({ result }) => changeOf(result, source)),
        tests: [],
        nextSteps: [],
      });
    }

    const byStatement = Map.groupBy(
      withStatus('Survived'),
      ({ place }) => `${String(place.start.line)}:${String(place.start.column)}`,
    );
    for (const group of byStatement.values()) {
      const { place, codeUnit } = group[0]!;
      const end = Math.max(...group.map((m) => m.place.end.line));
      const text = lines.slice(place.start.line - 1, end);
      const names = [...new Set(group.map((m) => m.result.mutatorName))];
      const startsLine = (text[0] ?? '').slice(0, place.start.column - 1).trim() === '';
      items.push({
        kind: 'weakTest',
        file,
        codeUnit,
        lines: range(place.start.line, end),
        wholeUnit: false,
        source: text,
        changes: group.map(({ result }) => changeOf(result, source)),
        tests: [...new Set(group.flatMap((m) => m.result.coveredBy ?? []))].map((id) => testNames.get(id) ?? id),
        nextSteps: [...new Set(names.map(nextStepOf))],
        ...(startsLine ? { comment: `" Stryker disable next-line ${names.join(',')}: ` } : {}),
      });
    }

    for (const group of Map.groupBy(
      withStatus('Ignored'),
      ({ place, result }) => `${String(place.start.line)}:${result.statusReason ?? ''}`,
    ).values()) {
      const { place, codeUnit, result } = group[0]!;
      const reason = result.statusReason ?? '';
      accepted.push({ file, codeUnit, line: place.start.line, reason, mutants: group.length });
    }

    const name = objectOf(file);
    const object = objects.get(name) ?? { name, items: [], detected: 0, valid: 0 };
    object.items.push(...items.sort((a, b) => a.lines[0]! - b.lines[0]!));
    object.detected += withStatus('Killed', 'Timeout').length;
    object.valid += valid.length;
    objects.set(name, object);
  }
  return {
    objects: [...objects.values()].sort((a, b) => b.items.length - a.items.length || (a.name < b.name ? -1 : 1)),
    accepted,
    errors,
  };
}

/** `src/zcl_x.clas.locals_imp.abap` → `ZCL_X` */
function objectOf(file: string): string {
  return file
    .slice(file.lastIndexOf('/') + 1)
    .split('.')[0]!
    .replaceAll('#', '/')
    .toUpperCase();
}

function range(first: number, last: number): number[] {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

const operatorOf = (mutatorName: string) => mutatorName.slice(mutatorName.indexOf('.') + 1);

function changeOf(result: schema.MutantResult, source: string): TodoChange {
  const operator = operatorOf(result.mutatorName);
  const from = oneLine(textAt(source, result.location));
  const to = oneLine(result.replacement ?? '');
  const block = /^(.*)BodyRemoval$/.exec(operator)?.[1];
  const change =
    block !== undefined
      ? `the code inside ${block === 'Method' || block === 'Form' || block === 'Function' ? `the ${block.toLowerCase()}` : block.replace(/(?<=[a-z])(?=[A-Z])/g, ' ').toUpperCase()} is removed`
      : /Condition(ToTrue|ToFalse)$/.test(operator)
        ? `the condition is always ${operator.endsWith('True') ? 'true' : 'false'}`
        : { from, to };
  return { id: result.id, mutator: result.mutatorName, change };
}

function textAt(source: string, { start, end }: schema.Location): string {
  const lines = source.split('\n').slice(start.line - 1, end.line);
  lines[lines.length - 1] = lines.at(-1)?.slice(0, end.column - 1) ?? '';
  lines[0] = lines[0]?.slice(start.column - 1) ?? '';
  return lines.join('\n');
}

function oneLine(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 100 ? `${line.slice(0, 99)}…` : line;
}

/** What would let a test notice the change; a hint from the kind of the mutator, not from the code. */
function nextStepOf(mutatorName: string): string {
  const operator = operatorOf(mutatorName);
  if (/Boundary$/.test(operator)) {
    return 'Add a test case exactly at the boundary, where both sides of the comparison are equal.';
  }
  if (/ConditionToTrue$/.test(operator)) {
    return 'Add a test case in which the condition is false, and check the result.';
  }
  if (/ConditionToFalse$/.test(operator)) {
    return 'Add a test case in which the condition is true, and check the result.';
  }
  if (/Removal$/.test(operator)) {
    return 'Check what this code does: assert the value, table or call it is there for.';
  }
  if (/Literal$/.test(mutatorName.split('.')[0]!)) {
    return 'Assert a result that depends on this value.';
  }
  return 'Use test data for which the change gives a different result, and assert that result.';
}

const esc = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const plural = (n: number, one: string, many = `${one}s`): string => `${String(n)} ${n === 1 ? one : many}`;

/** Up to this many places, the objects are unfolded; more would push the report too far down. */
const UNFOLD_ALL = 10;
/** So many tests, and changes, of a place are named; the others only counted. */
const SHOWN = 5;

/**
 * The list as HTML. A script limits it to the folder, file or test file the report below shows (`showTodo`, called by the
 * script of the mutator table), copies comments and jumps into the report.
 */
export function todoListHtml(report: schema.MutationTestResult, mutants?: ReadonlyMap<string, MappedMutant>): string {
  const { objects, accepted, errors } = todoList(report, mutants);
  if (objects.length === 0) {
    return '';
  }
  // The report below leaves out the folders all files share
  const shortNames = Object.keys(normalizeFileNames(report.files));
  const short = new Map(Object.keys(report.files).map((file, i) => [file, shortNames[i]!]));
  const testFiles = new Map(
    Object.entries(normalizeFileNames(report.testFiles ?? {})).flatMap(([file, { tests }]) =>
      tests.map((t): [string, string] => [t.name, file]),
    ),
  );
  const names: Names = { short, testFiles };
  const counts = Object.entries(report.files).map(([file, { mutants: results }]) => {
    const n = (...statuses: schema.MutantStatus[]) => results.filter((m) => statuses.includes(m.status)).length;
    return {
      file: short.get(file)!,
      detected: n('Killed', 'Timeout'),
      valid: n('Killed', 'Timeout', 'Survived', 'NoCoverage'),
    };
  });
  const open = objects.filter((o) => o.items.length > 0);
  const tested = objects.filter((o) => o.valid > 0);
  const fine = tested.filter((o) => o.items.length === 0);
  const items = open.flatMap((o) => o.items);
  const count = (kind: TodoItem['kind']) => items.filter((i) => i.kind === kind).length;
  const detected = objects.reduce((n, o) => n + o.detected, 0);
  const valid = objects.reduce((n, o) => n + o.valid, 0);
  const badges = [
    count('noTest') > 0 ? `<span class="badge no-test">${plural(count('noTest'), 'place')} without a test</span>` : '',
    count('weakTest') > 0
      ? `<span class="badge weak-test">${plural(count('weakTest'), 'place')} where tests check too little</span>`
      : '',
    `<span class="badge fine">${String(fine.length)} of ${plural(tested.length, 'object')} without open points</span>`,
  ];
  const headline =
    items.length > 0
      ? `${plural(items.length, 'place')} to check`
      : valid > 0
        ? 'Nothing to do: the tests noticed every change'
        : 'No results: no mutant was tested';
  return `<section id="todo-list">
  <h1>${headline}</h1>
  <p class="back" hidden><a href="#mutant">← Show all places</a></p>
  <p class="badges">${badges.join(' ')}</p>
  <p class="hint">stryker-abap changed the code in ${plural(valid, 'way')}; the tests noticed ${String(detected)}.${
    items.length > 0 ? ' Below is every change they did not notice.' : ''
  }${errors > 0 ? ` ${plural(errors, 'more change')} could not be tested (errors, see the report below).` : ''}</p>
${open.map((o) => objectHtml(o, items.length <= UNFOLD_ALL, names)).join('\n')}
${foldedHtml(
  'accepted',
  'Accepted with a Stryker disable comment',
  'place',
  '',
  accepted.map(
    (a) =>
      `<li data-file="${esc(short.get(a.file)!)}"><a href="${esc(hrefOf(a.file, names))}">${esc(place(a.codeUnit, a.file))}, line ${String(a.line)}</a> (${plural(a.mutants, 'change')}): ${esc(a.reason)}</li>`,
  ),
)}
${foldedHtml(
  'fine',
  'In order',
  'object',
  ', the tests noticed every change',
  fine.map((o) => `<li>${esc(o.name)} <span class="muted">${plural(o.valid, 'change')}</span></li>`),
)}
  <script>
    const TODO_COUNTS = ${JSON.stringify(counts).replace(/</g, '\\u003c')};
    const TODO_UNFOLD = ${String(UNFOLD_ALL)};
${TODO_SCRIPT}
  </script>
</section>`;
}

/** A folded list; the script updates its count. */
function foldedHtml(kind: string, title: string, noun: string, rest: string, entries: readonly string[]): string {
  const n = entries.length;
  return n === 0
    ? ''
    : `  <details class="folded ${kind}"><summary>${title}: <span class="count">${String(n)}</span> ${noun}${n === 1 ? '' : 's'}${rest}</summary><ul>${entries.join('')}</ul></details>`;
}

/** File names as the report below shows them: without the folders all files share. */
interface Names {
  readonly short: ReadonlyMap<string, string>;
  /** Test name → its file */
  readonly testFiles: ReadonlyMap<string, string>;
}

function hrefOf(file: string, { short }: Names): string {
  return '#' + ['mutant', ...short.get(file)!.split('/')].map(encodeURIComponent).join('/');
}

/** `ZCL_X=>RUN`; the file name where the code unit is not known. */
function place(codeUnit: string, file: string): string {
  return codeUnit === '' ? file.slice(file.lastIndexOf('/') + 1) : codeUnit;
}

function objectHtml({ name, items }: TodoObject, isOpen: boolean, names: Names): string {
  const level = items.some((i) => i.kind === 'noTest') ? 'no-test' : 'weak-test';
  return `  <details class="object ${level}"${isOpen ? ' open' : ''}>
    <summary>${esc(name)} <span class="muted">${plural(items.length, 'place')} to check</span></summary>
${items.map((item) => itemHtml(item, names)).join('\n')}
  </details>`;
}

function itemHtml(item: TodoItem, names: Names): string {
  const href = hrefOf(item.file, names);
  const testFiles = new Set(item.tests.map((t) => names.testFiles.get(t)).filter((f) => f !== undefined));
  const article = `    <article class="${item.kind === 'noTest' ? 'no-test' : 'weak-test'}" data-file="${esc(names.short.get(item.file)!)}" data-tests="${esc(JSON.stringify([...testFiles]))}">`;
  const { lines } = item;
  const where = `${esc(place(item.codeUnit, item.file))}${item.wholeUnit ? '' : `, ${lines.length === 1 ? 'line' : 'lines'} ${lineList(lines)}`}`;
  const head = (badge: string, text: string) =>
    `      <h2><a href="${esc(href)}" title="Show ${esc(item.file)}, then its code">${where}</a> <span class="badge ${badge}">${text}</span></h2>`;
  if (item.kind === 'noTest') {
    const goal = item.wholeUnit ? 'Write a test that calls it' : 'Write a test that gets there';
    return `${article}
${head('no-test', 'No test runs this code')}
      <p class="next"><strong>Next step:</strong> ${goal} and checks the result.</p>
    </article>`;
  }
  const code = item.source
    .map((text, i) => `<span class="line">${String(lines[0]! + i)}</span>${esc(text)}`)
    .join('\n');
  const changes = item.changes.map(({ change, mutator, id }) => {
    const text =
      typeof change === 'string'
        ? esc(change)
        : change.to === ''
          ? `<code>${esc(change.from)}</code> is removed`
          : `<code>${esc(change.from)}</code> becomes <code>${esc(change.to)}</code>`;
    return `<li>${text} <span class="muted" title="Mutant ${esc(id)}">${esc(mutator)}</span></li>`;
  });
  // The tests of the object itself without its name in front
  const own = `${objectOf(item.file)}: `;
  const tests = item.tests.map((t) => `<code>${esc(t.startsWith(own) ? t.slice(own.length) : t)}</code>`);
  const comment =
    item.comment === undefined
      ? ''
      : `
      <p class="accept">Is there such a test already, or is the result right in either case? Then no test can notice the change: simplify the code, or accept it with this comment before line ${String(lines[0])}:
        <code class="comment">${esc(item.comment)}&lt;reason&gt;</code> <button type="button" data-copy="${esc(item.comment)}">Copy</button></p>`;
  return `${article}
${head('weak-test', 'Tests check too little')}
      <pre>${code}</pre>
      <p>No test fails when:</p>
      <ul>${shown(
        changes,
        (c) => c.join(''),
        (n) => `<li class="muted">and ${plural(n, 'more change')}, see the report below</li>`,
      )}</ul>
${
  tests.length === 0
    ? ''
    : `      <p>Tests that run it: ${shown(
        tests,
        (t) => t.join(', '),
        (n) => ` <span class="muted">and ${String(n)} more</span>`,
      )}</p>\n`
}      <p class="next"><strong>Next step:</strong> ${item.nextSteps.map(esc).join(' ')}</p>${comment}
    </article>`;
}

function shown(all: readonly string[], join: (some: readonly string[]) => string, more: (n: number) => string): string {
  return join(all.slice(0, SHOWN)) + (all.length > SHOWN ? more(all.length - SHOWN) : '');
}

/** `[3, 4, 5, 9]` → `3–5, 9` */
function lineList(lines: readonly number[]): string {
  const ranges: [number, number][] = [];
  for (const line of lines) {
    const last = ranges.at(-1);
    if (last !== undefined && line === last[1] + 1) {
      last[1] = line;
    } else {
      ranges.push([line, line]);
    }
  }
  return ranges.map(([a, b]) => (a === b ? String(a) : `${String(a)}–${String(b)}`)).join(', ');
}

export const TODO_CSS = `
#todo-list { font-family: system-ui, sans-serif; font-size: 15px; line-height: 1.5; margin: 24px 38px 32px; color: #212529; --box: #f6f8fa; --line: #d0d7de; --red: #cf222e; --orange: #bc4c00; --green: #1a7f37; --link: #0969da; }
[data-theme='dark'] #todo-list { color: #e5e7eb; --box: #27272a; --line: #3f3f46; --red: #ff7b72; --orange: #f0883e; --green: #3fb950; --link: #58a6ff; }
#todo-list h1 { font-size: 28px; line-height: 1.25; margin: 0 0 8px; overflow-wrap: anywhere; }
#todo-list [hidden] { display: none; }
#todo-list h2 { font-size: 16px; margin: 0 0 8px; }
#todo-list p { margin: 6px 0; }
#todo-list a { color: var(--link); }
#todo-list .muted, #todo-list .hint { opacity: 0.7; font-weight: normal; }
#todo-list .badge { display: inline-block; padding: 1px 10px; border: 1px solid currentColor; border-radius: 999px; font-size: 13px; font-weight: 600; white-space: nowrap; }
#todo-list .badge.no-test { color: var(--red); }
#todo-list .badge.weak-test { color: var(--orange); }
#todo-list .badge.fine { color: var(--green); }
#todo-list details { margin: 12px 0; }
#todo-list summary { cursor: pointer; font-size: 17px; font-weight: 600; }
#todo-list details.object { border-left: 4px solid var(--orange); padding-left: 14px; }
#todo-list details.object.no-test { border-left-color: var(--red); }
#todo-list article { margin: 12px 0; padding: 12px 16px; border: 1px solid var(--line); border-radius: 8px; max-width: 1100px; }
#todo-list pre { margin: 8px 0; padding: 8px 12px; overflow-x: auto; background: var(--box); border-radius: 6px; }
#todo-list .line { display: inline-block; min-width: 3em; opacity: 0.5; user-select: none; }
#todo-list code, #todo-list pre { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 13px; }
#todo-list code { background: var(--box); padding: 1px 5px; border-radius: 4px; overflow-wrap: anywhere; }
#todo-list ul { margin: 6px 0; padding-left: 24px; }
#todo-list .accept { font-size: 14px; }
#todo-list button { font: inherit; font-size: 13px; cursor: pointer; }
`;

const TODO_SCRIPT = `
    const showTodo = (() => {
      const root = document.getElementById('todo-list');
      const all = (selector, from = root) => [...from.querySelectorAll(selector)];
      const title = root.querySelector('h1');
      const hint = root.querySelector('.hint');
      const badges = root.querySelector('.badges');
      const objects = all('details.object').map((el) => ({ el, open: el.open, count: el.querySelector('summary .muted') }));
      const whole = { title: title.textContent, hint: hint.textContent, badges: badges.innerHTML };
      const places = (n) => n + (n === 1 ? ' place' : ' places');
      const badge = (level, n, text) => (n === 0 ? '' : '<span class="badge ' + level + '">' + places(n) + text + '</span> ');

      /** Limits the list to a folder or file, or to the code the tests of a test file run. */
      return (view, path, toTop) => {
        const prefix = path.join('/');
        const isAll = prefix === '';
        const inPath = (file) => isAll || file === prefix || file.startsWith(prefix + '/');
        const isTest = view === 'test' && !isAll;
        const matches = (el) => (isTest ? JSON.parse(el.dataset.tests ?? '[]').some(inPath) : inPath(el.dataset.file));
        for (const el of all('article, li[data-file]')) el.hidden = !matches(el);
        const shown = all('article').filter((el) => !el.hidden);
        for (const { el, open, count } of objects) {
          const n = all('article', el).filter((a) => !a.hidden).length;
          el.hidden = n === 0;
          el.open = isAll ? open : shown.length <= TODO_UNFOLD;
          count.textContent = places(n) + ' to check';
        }
        for (const el of all('details.folded')) {
          const n = all('li', el).filter((li) => !li.hidden).length;
          el.hidden = n === 0 || (!isAll && el.classList.contains('fine'));
          el.querySelector('.count').textContent = n;
        }
        root.querySelector('.back').hidden = isAll;
        const level = (name) => shown.filter((el) => el.classList.contains(name)).length;
        const files = TODO_COUNTS.filter((c) => inPath(c.file));
        const sum = (key) => files.reduce((n, c) => n + c[key], 0);
        title.textContent = isAll
          ? whole.title
          : isTest
            ? places(shown.length) + ' to check in the code that ' + prefix + ' tests'
            : shown.length === 0
              ? prefix + (sum('valid') === 0 ? ': no results' : ': nothing to do')
              : prefix + ': ' + places(shown.length) + ' to check';
        hint.hidden = isTest;
        hint.textContent = isAll
          ? whole.hint
          : 'stryker-abap changed the code here in ' + sum('valid') + (sum('valid') === 1 ? ' way' : ' ways') +
            '; the tests noticed ' + sum('detected') + '.';
        badges.innerHTML = isAll
          ? whole.badges
          : badge('no-test', level('no-test'), ' without a test') +
            badge('weak-test', level('weak-test'), ' where tests check too little');
        if (toTop) window.scrollTo(0, 0);
      };
    })();
    document.getElementById('todo-list').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-copy]');
      if (button !== null) {
        const text = button.dataset.copy;
        const done = () => { button.textContent = 'Copied'; };
        // Pages opened from disk may have no clipboard access
        const fallback = () => {
          const area = document.createElement('textarea');
          area.value = text;
          document.body.append(area);
          area.select();
          if (document.execCommand('copy')) done();
          area.remove();
        };
        if (navigator.clipboard === undefined) fallback();
        else navigator.clipboard.writeText(text).then(done, fallback);
        return;
      }
      const link = event.target.closest('a[href^="#mutant"]');
      if (link !== null) {
        // A filter of the mutator table could hide the file; the browser follows the link afterwards
        document.querySelector('#mutator-filter:not([hidden]) button.close')?.click();
        // The first click shows what concerns the file, the next one its code
        if (link.getAttribute('href') === window.location.hash) {
          event.preventDefault();
          document.querySelector('mutation-test-report-app').scrollIntoView();
        } else {
          window.scrollTo(0, 0);
        }
      }
    });`;
