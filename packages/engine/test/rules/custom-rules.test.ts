// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  AbapProject,
  MutatorFilter,
  MutatorRegistry,
  RULES_SCHEMA_FILE,
  RuleError,
  createProjectRegistry,
  findMutations,
  generateSchemata,
  loadRuleFile,
  ruleMutator,
  type AbapSourceFile,
  type RuleDefinition,
} from '@abap/stryker-engine';

/** Declarative rules of `stryker-abap.rules.json`. */

const SWITCH_CLASS_FILE: AbapSourceFile = {
  path: 'zcl_stryker_abap.clas.abap',
  content: readFileSync(
    fileURLToPath(new URL('../../../abap-lib/abap/zcl_stryker_abap.clas.abap', import.meta.url)),
    'utf8',
  ),
};

const LOGGER: AbapSourceFile = {
  path: 'zcl_logger.clas.abap',
  content: `CLASS zcl_logger DEFINITION PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS log IMPORTING iv_text TYPE string.
ENDCLASS.
CLASS zcl_logger IMPLEMENTATION.
  METHOD log.
  ENDMETHOD.
ENDCLASS.
`,
};

const classWith = (body: string) => `CLASS zcl_t DEFINITION PUBLIC.
  PUBLIC SECTION.
    METHODS m IMPORTING iv_a TYPE i iv_b TYPE i RETURNING VALUE(rv) TYPE string.
ENDCLASS.

CLASS zcl_t IMPLEMENTATION.
  METHOD m.
${body}
  ENDMETHOD.
ENDCLASS.
`;

const project = (body: string) =>
  AbapProject.fromFiles([{ path: 'zcl_t.clas.abap', content: classWith(body) }, LOGGER, SWITCH_CLASS_FILE]);

/** The plan's two example rules, verbatim. */
const EXAMPLE_RULES: RuleDefinition[] = [
  {
    name: 'CustomLoggerRemoval',
    description: 'Aufrufe des Loggers entfernen',
    match: { statement: 'Call', pattern: 'zcl_logger=>*' },
    action: { type: 'remove' },
  },
  {
    name: 'CustomCurrencySwap',
    match: { expression: 'Constant', pattern: "'EUR'" },
    action: { type: 'replace', with: "'USD'" },
  },
];

function mutationsOf(rules: RuleDefinition[], body: string) {
  const registry = new MutatorRegistry(rules.map((r, i) => ruleMutator(r, `rules[${i}]`)));
  const p = project(body);
  const found = findMutations(p, { registry, filter: new MutatorFilter() }).filter((m) => m.file === 'zcl_t.clas.abap');
  return {
    found,
    lines: found.map((m) => `${m.mutatorName}.${m.operator} ${m.range.start.line}: ${m.original} -> ${m.replacement}`),
    schemata: generateSchemata(p, found),
  };
}

describe('declarative rules', () => {
  it('the example rules yield their mutants, also in lower case and over several lines', () => {
    const { lines, schemata } = mutationsOf(
      EXAMPLE_RULES,
      `    zcl_logger=>log( 'Start' ).
    ZCL_LOGGER=>LOG(
      iv_text = 'Ende' ).
    cl_demo_output=>write( 'EUR-x' ).
    rv = 'EUR'.
    rv = 'eur'.
    rv = |EUR|.`,
    );
    expect(lines).toEqual([
      "CustomLoggerRemoval.Removal 8: zcl_logger=>log( 'Start' ). -> ",
      "CustomLoggerRemoval.Removal 9: ZCL_LOGGER=>LOG(\n      iv_text = 'Ende' ). -> ",
      "CustomCurrencySwap.Replacement 12: 'EUR' -> 'USD'",
    ]);
    // Other classes and other literals stay alone; every mutant is valid ABAP
    expect(schemata.compileErrors.map((e) => e.reason)).toEqual([]);
  });

  it('regex with groups, ${token:n}, swap and negate', () => {
    const rules: RuleDefinition[] = [
      {
        name: 'CustomLogText',
        match: { statement: 'Call', regex: "LOG\\( '(\\w+)' \\)" },
        action: { type: 'replace', with: "zcl_logger=>log( '$1!' )" },
      },
      {
        name: 'CustomOperandSwap',
        match: { expression: 'Compare', pattern: '* < *' },
        action: { type: 'swap', tokens: [3, 1] },
      },
      {
        name: 'CustomFirstToken',
        match: { statement: 'Move', pattern: 'RV = *' },
        action: { type: 'replace', with: '${token:1} = `x`' },
      },
      { name: 'CustomIfNegation', match: { statement: 'If' }, action: { type: 'negate' } },
    ];
    const { lines, schemata } = mutationsOf(
      rules,
      `    zcl_logger=>log( 'Hallo' ).
    IF iv_a < iv_b AND iv_b > 0.
      rv = 'a'.
    ENDIF.`,
    );
    expect(lines).toEqual([
      "CustomLogText.Replacement 8: zcl_logger=>log( 'Hallo' ) -> zcl_logger=>log( 'Hallo!' )",
      'CustomOperandSwap.Swap 9: iv_a < iv_b -> iv_b < iv_a',
      'CustomIfNegation.Negation 9: iv_a < iv_b AND iv_b > 0 -> NOT ( iv_a < iv_b AND iv_b > 0 )',
      "CustomFirstToken.Replacement 10: rv = 'a' -> rv = `x`",
    ]);
    expect(schemata.compileErrors.map((e) => e.reason)).toEqual([]);
  });

  it('negate of a single comparison gives the same text as EqualityOperator', () => {
    const { lines } = mutationsOf(
      [{ name: 'CustomNegation', match: { statement: 'If' }, action: { type: 'negate' } }],
      `    if iv_a < iv_b.
    endif.`,
    );
    expect(lines).toEqual(['CustomNegation.Negation 8: < -> >=']);
  });

  it('remove leaves statements that open a block alone', () => {
    expect(() =>
      ruleMutator({ name: 'CustomIfRemoval', match: { statement: 'If' }, action: { type: 'remove' } }, 'rules[0]'),
    ).toThrow('rules[0] (CustomIfRemoval): "remove" cannot remove "If": it opens or closes a block');
  });

  it.each<[string, Partial<RuleDefinition>, string]>([
    ['statement and expression', { match: { statement: 'Call', expression: 'Constant' } }, 'exactly one of'],
    ['neither', { match: {} }, 'exactly one of'],
    [
      'a typo in the class',
      { match: { statement: 'Cal' } },
      'match.statement "Cal" is no abaplint statement (Statements.*); did you mean "Call"?',
    ],
    ['the wrong case', { match: { expression: 'constant' } }, 'did you mean "Constant"?'],
    ['pattern and regex', { match: { statement: 'Call', pattern: '*', regex: '.' } }, 'not both'],
    ['an invalid regex', { match: { statement: 'Call', regex: '(' } }, '"regex" is no valid regular expression'],
    [
      '$1 without regex',
      { match: { statement: 'Call' }, action: { type: 'replace', with: '$1' } },
      'need "regex" with groups',
    ],
    [
      '$2 with one group',
      { match: { statement: 'Call', regex: '(A)' }, action: { type: 'replace', with: '$2' } },
      'uses $2, but "regex" has 1 group(s)',
    ],
    [
      'negate without condition',
      { match: { statement: 'Move' }, action: { type: 'negate' } },
      '"negate" needs a condition',
    ],
    ['Open SQL', { match: { statement: 'Select' } }, 'Open SQL statements ("Select") are not mutated'],
    ['with on remove', { action: { type: 'remove', with: 'x' } as never }, 'action "remove" takes no "with"'],
    ['swap of one token', { action: { type: 'swap', tokens: [2, 2] } }, '"swap" needs two different tokens'],
  ])('refuses %s', (_, change, message) => {
    const rule = {
      name: 'CustomX',
      match: { statement: 'Call' },
      action: { type: 'remove' },
      ...change,
    } as unknown as RuleDefinition;
    expect(() => ruleMutator(rule, 'rules[0]')).toThrow(RuleError);
    expect(() => ruleMutator(rule, 'rules[0]')).toThrow(message);
  });
});

describe('rules files and plugins', () => {
  const dir = () => mkdtempSync(path.join(tmpdir(), 'stryker-abap-rules-'));

  it('loads a rules file that refers to the shipped schema', async () => {
    const schema = JSON.parse(readFileSync(RULES_SCHEMA_FILE, 'utf8')) as { $id: string };
    const file = path.join(dir(), 'stryker-abap.rules.json');
    writeFileSync(file, JSON.stringify({ $schema: schema.$id, rules: EXAMPLE_RULES }));
    expect((await loadRuleFile(file)).map((m) => [m.name, m.origin, m.operators])).toEqual([
      ['CustomLoggerRemoval', 'custom', ['Removal']],
      ['CustomCurrencySwap', 'custom', ['Replacement']],
    ]);
  });

  it('reports schema errors by path, all at once', async () => {
    const file = path.join(dir(), 'rules.json');
    writeFileSync(
      file,
      JSON.stringify({
        rules: [
          { name: 'customX', match: { statement: 'Call', patern: '*' }, action: { type: 'delete' } },
          { name: 'CustomY', match: { statement: 'Call' } },
        ],
      }),
    );
    await expect(loadRuleFile(file)).rejects.toThrow(
      `${file}: invalid rules:\n` +
        '  rules[0].name must be PascalCase, e.g. "CustomLoggerRemoval"\n' +
        '  rules[0].match has the unknown property "patern"\n' +
        '  rules[0].action.type must be one of "remove", "replace", "swap", "negate"\n' +
        '  rules[1] needs "action"',
    );
  });

  it('builds the project registry from rules and plugins and refuses a name twice', async () => {
    const project = dir();
    writeFileSync(path.join(project, 'rules.json'), JSON.stringify({ rules: EXAMPLE_RULES }));
    mkdirSync(path.join(project, 'mutators'));
    const engine = new URL('../../dist/index.js', import.meta.url).href;
    writeFileSync(
      path.join(project, 'mutators', 'commit.mjs'),
      `import { Statements, defineAbapMutator, rangeOf } from '${engine}';
export default defineAbapMutator({
  name: 'CustomCommitRemoval',
  origin: 'custom',
  operators: ['Removal'],
  *mutate(node) {
    if (node.get() instanceof Statements.Commit) {
      yield { operator: 'Removal', range: rangeOf(node), replacement: '', scope: 'statement' };
    }
  },
});
`,
    );
    const registry = await createProjectRegistry({
      projectDir: project,
      customRules: ['rules.json'],
      mutatorPlugins: ['mutators/*.mjs'],
    });
    expect(
      registry
        .list()
        .filter((m) => m.origin === 'custom')
        .map((m) => m.name),
    ).toEqual(['CustomCommitRemoval', 'CustomCurrencySwap', 'CustomLoggerRemoval']);
    const p = AbapProject.fromFiles([
      { path: 'zcl_t.clas.abap', content: classWith('    COMMIT WORK.') },
      SWITCH_CLASS_FILE,
    ]);
    expect(
      findMutations(p, { registry, filter: new MutatorFilter({ include: ['CustomCommitRemoval'] }) }).map(
        (m) => m.original,
      ),
    ).toEqual(['COMMIT WORK.']);

    writeFileSync(
      path.join(project, 'twice.json'),
      JSON.stringify({ rules: [{ ...EXAMPLE_RULES[0], name: 'EqualityOperator' }] }),
    );
    await expect(createProjectRegistry({ projectDir: project, customRules: ['twice.json'] })).rejects.toThrow(
      'twice.json: Mutator "EqualityOperator" is already registered.',
    );
  });

  it('refuses plugins without origin custom and globs without files', async () => {
    const project = dir();
    writeFileSync(
      path.join(project, 'bad.mjs'),
      `export default { name: 'CustomBad', origin: 'abap', mutate() { return []; } };`,
    );
    await expect(createProjectRegistry({ projectDir: project, mutatorPlugins: ['bad.mjs'] })).rejects.toThrow(
      "(CustomBad): a plugin mutator needs origin: 'custom'",
    );
    await expect(createProjectRegistry({ projectDir: project, mutatorPlugins: ['none/*.mjs'] })).rejects.toThrow(
      'abap.mutatorPlugins: "none/*.mjs" matches no file',
    );
  });
});

it('a rule also works on one part of a chained statement', () => {
  const rule: RuleDefinition = { name: 'CustomClear', match: { statement: 'Clear' }, action: { type: 'remove' } };
  const registry = new MutatorRegistry([ruleMutator(rule, 'rules[0]')]);
  const p = project('    DATA: a TYPE i, b TYPE i.\n    CLEAR: a, b.');
  const result = generateSchemata(p, findMutations(p, { registry }));
  expect(result.mutants).toHaveLength(2);
  expect(result.compileErrors).toEqual([]);
});
