// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  AbapProject,
  DEFAULT_IGNORE_REASON,
  MutatorFilter,
  findMutations,
  generateSchemata,
  type AbapSourceFile,
  type FoundMutation,
} from '@abap/stryker-engine';

/** `Stryker disable`/`restore` comments in ABAP. */

const SWITCH_CLASS_FILE: AbapSourceFile = {
  path: 'zcl_stryker_abap.clas.abap',
  content: readFileSync(
    fileURLToPath(new URL('../../../abap-lib/abap/zcl_stryker_abap.clas.abap', import.meta.url)),
    'utf8',
  ),
};

const classWith = (body: string) => `CLASS zcl_t DEFINITION PUBLIC.
  PUBLIC SECTION.
    METHODS m IMPORTING iv_a TYPE i RETURNING VALUE(rv) TYPE i.
ENDCLASS.

CLASS zcl_t IMPLEMENTATION.
  METHOD m.
${body}
  ENDMETHOD.
ENDCLASS.
`;

const project = (body: string) =>
  AbapProject.fromFiles([{ path: 'zcl_t.clas.abap', content: classWith(body) }, SWITCH_CLASS_FILE]);

/** Only the groups the tests look at, so the lists stay short. */
const filter = new MutatorFilter({ include: ['EqualityOperator', 'ArithmeticOperator', 'AbapSubrc'] });

function found(body: string, warnings: string[] = []): FoundMutation[] {
  return findMutations(project(body), { filter, onWarning: (w) => warnings.push(w) });
}

/** `Group.Operator line: original -> replacement [ignored: reason]` */
const describe_ = (m: FoundMutation) =>
  `${m.mutatorName}.${m.operator} ${m.range.start.line}: ${m.original} -> ${m.replacement}` +
  (m.ignoreReason === undefined ? '' : ` [ignored: ${m.ignoreReason}]`);

describe('Stryker disable comments', () => {
  it('disable next-line ignores the next statement with its reason, only for the named group', () => {
    const result = found(`    " Stryker disable next-line EqualityOperator: Grenzwert fachlich irrelevant
    IF iv_a > 0.
      rv = iv_a + 1.
    ENDIF.
    rv = rv * 2.`);
    expect(result.map(describe_)).toEqual([
      'EqualityOperator.GreaterThanBoundary 9: > -> >= [ignored: Grenzwert fachlich irrelevant]',
      'EqualityOperator.GreaterThanNegation 9: > -> <= [ignored: Grenzwert fachlich irrelevant]',
      'ArithmeticOperator.AdditionNegation 10: + -> -',
      'ArithmeticOperator.MultiplicationNegation 12: * -> /',
    ]);
  });

  it('accepts * comments, Group.Operator, several names, any case and the default reason', () => {
    const result = found(`* Stryker disable next-line equalityoperator.greaterthanboundary, ArithmeticOperator
    IF iv_a > iv_a + 1.
    ENDIF.`);
    expect(result.map(describe_)).toEqual([
      `EqualityOperator.GreaterThanBoundary 9: > -> >= [ignored: ${DEFAULT_IGNORE_REASON}]`,
      'EqualityOperator.GreaterThanNegation 9: > -> <=',
      `ArithmeticOperator.AdditionNegation 9: + -> - [ignored: ${DEFAULT_IGNORE_REASON}]`,
    ]);
  });

  it('next-line covers every line of the next statement, also from a comment at the end of a line', () => {
    const result = found(`    rv = 1. " Stryker disable next-line all
    rv = iv_a
       + 1
       - 2.
    rv = rv * 2.`);
    expect(result.filter((m) => m.ignoreReason !== undefined).map((m) => m.range.start.line)).toEqual([10, 11]);
    expect(result.filter((m) => m.ignoreReason === undefined).map(describe_)).toEqual([
      'ArithmeticOperator.MultiplicationNegation 12: * -> /',
    ]);
  });

  it('next-line covers all parts of a chained statement, but not the next statement', () => {
    const body = `    " Stryker disable next-line AbapClear: egal
    CLEAR: rv,
           rv.
    CLEAR rv.`;
    const clears = findMutations(project(body)).filter((m) => m.mutatorName === 'AbapClear');
    // The parts of the chain start where the chain starts
    expect(clears.map((m) => [m.statementRange.start.line, m.ignoreReason])).toEqual([
      [9, 'egal'],
      [9, 'egal'],
      [11, undefined],
    ]);
  });

  it('disable without next-line holds until restore; restore next-line lifts it for one statement', () => {
    const result = found(`    rv = iv_a + 1.
    " Stryker disable all: Altcode
    rv = iv_a + 2.
    " Stryker restore next-line ArithmeticOperator
    rv = iv_a + 3.
    rv = iv_a + 4.
    " Stryker restore all
    rv = iv_a + 5.`);
    expect(result.map((m) => `${m.original}${m.replacement} ${m.range.start.line}: ${m.ignoreReason ?? '-'}`)).toEqual([
      '+- 8: -',
      '+- 10: Altcode',
      '+- 12: -',
      '+- 13: Altcode',
      '+- 15: -',
    ]);
  });

  it('a disabled Stryker group does not let the same mutation of an ABAP group through', () => {
    // EqualityOperator and AbapSubrc both yield `sy-subrc <> 0`; the Stryker group wins the deduplication
    const result = found(`    " Stryker disable next-line EqualityOperator
    IF sy-subrc = 0.
    ENDIF.`);
    expect(result.filter((m) => m.replacement === '<>').map(describe_)).toEqual([
      `EqualityOperator.EqualityNegation 9: = -> <> [ignored: ${DEFAULT_IGNORE_REASON}]`,
    ]);
    // Only the mutations of the ABAP group that differ from EqualityOperator's stay active
    expect(result.filter((m) => m.ignoreReason === undefined).map(describe_)).toEqual([
      'AbapSubrc.SubrcCheckRemoval 9: sy-subrc = 0 -> abap_true = abap_true',
    ]);
  });

  it('warns about names that are no mutator, like Stryker', () => {
    const warnings: string[] = [];
    found(
      `    " Stryker disable next-line EqualityOperatr, AbapSubrc.SubrcCheckRemoval
    rv = 1.`,
      warnings,
    );
    expect(warnings).toEqual([
      `Unused 'Stryker disable/restore' comment: no mutator named 'equalityoperatr' (zcl_t.clas.abap:8). ` +
        'Run "stryker-abap list-mutators" for the names.',
    ]);
  });

  it('ignores comments that only mention Stryker and ABAP Doc', () => {
    const result = found(`    " Stryker is a mutation testing tool
    "! Stryker disable next-line all
    rv = iv_a + 1.`);
    expect(result.every((m) => m.ignoreReason === undefined)).toBe(true);
  });
});

describe('ignored mutants in the schemata', () => {
  const body = `    " Stryker disable next-line ArithmeticOperator: egal
    rv = iv_a + 1.
    rv = iv_a + 2.`;

  it('builds no switch point for them and keeps the IDs of all other mutants', () => {
    const mutations = found(body);
    const withComment = generateSchemata(project(body), mutations);
    expect(withComment.ignored.map((m) => [m.original + m.replacement, m.ignoreReason])).toEqual([['+-', 'egal']]);
    expect(withComment.mutants.map((m) => m.range.start.line)).toEqual([10]);
    expect(withComment.files.find((f) => f.path === 'zcl_t.clas.abap')?.content).not.toContain(
      withComment.ignored[0]!.id,
    );

    const plain = body.replace(/^.*Stryker.*\n/, '');
    const without = generateSchemata(project(plain), found(plain));
    expect(without.mutants.map((m) => m.id)).toEqual([withComment.ignored[0]!.id, withComment.mutants[0]!.id]);
  });
});
