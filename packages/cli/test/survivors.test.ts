// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { builtinMutators } from '@abap/stryker-engine';
import type { schema } from '@stryker-mutator/api/core';
import { describe, expect, it } from 'vitest';
import {
  SKILLS_DIR,
  bundledSkills,
  createProgram,
  formatSurvivors,
  installSkills,
  listSurvivors,
} from '@abap/stryker-cli';

const SOURCE = `CLASS zcl_x IMPLEMENTATION.
  METHOD run.
    IF iv_a > iv_b.
      rv = 1.
    ENDIF.
  ENDMETHOD.
ENDCLASS.
`;

const at = (line: number, column: number, endColumn: number): schema.Location => ({
  start: { line, column },
  end: { line, column: endColumn },
});

const REPORT: schema.MutationTestResult = {
  schemaVersion: '2',
  thresholds: { high: 80, low: 60 },
  files: {
    'src/zcl_y.clas.abap': {
      language: 'abap',
      source: 'CLASS zcl_y IMPLEMENTATION.\n  METHOD go.\n    rv = 2.\n  ENDMETHOD.\nENDCLASS.\n',
      mutants: [
        {
          id: 'y00000000001',
          mutatorName: 'AbapNumericLiteral.NumberIncrement',
          description: 'AbapNumericLiteral.NumberIncrement in ZCL_Y=>GO',
          location: at(3, 10, 11),
          replacement: '3',
          status: 'NoCoverage',
        },
      ],
    },
    'src/zcl_x.clas.abap': {
      language: 'abap',
      source: SOURCE,
      mutants: [
        {
          id: 'x00000000002',
          mutatorName: 'BlockStatement.IfBodyRemoval',
          description: 'BlockStatement.IfBodyRemoval in ZCL_X=>RUN',
          location: at(4, 7, 14),
          replacement: '',
          status: 'Killed',
          coveredBy: ['t1'],
          killedBy: ['t1'],
        },
        {
          id: 'x00000000001',
          mutatorName: 'EqualityOperator.GreaterThanBoundary',
          description: 'EqualityOperator.GreaterThanBoundary in ZCL_X=>RUN',
          location: at(3, 13, 14),
          replacement: '>=',
          status: 'Survived',
          coveredBy: ['t1', 't2'],
        },
      ],
    },
  },
  testFiles: {
    'src/zcl_x.clas.testclasses.abap': {
      tests: [
        { id: 't1', name: 'ZCL_X: ltc_x->greater', location: { start: { line: 9, column: 3 } } },
        { id: 't2', name: 'ZCL_X: ltc_x->equal' },
      ],
    },
  },
};

function project(report: schema.MutationTestResult | null = REPORT, file = 'reports/mutation/mutation.json') {
  const dir = mkdtempSync(path.join(tmpdir(), 'stryker-abap-survivors-'));
  if (report !== null) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), JSON.stringify(report));
  }
  return dir;
}

describe('stryker-abap survivors', () => {
  it('lists the undetected mutants in source order with the change and the covering tests', () => {
    const list = listSurvivors({ projectDir: project() });
    expect(list.report).toBe(path.join('reports', 'mutation', 'mutation.json'));
    expect(list.totals).toEqual({ mutants: 3, survived: 1, noCoverage: 1 });
    expect(list.survivors.map((s) => s.id)).toEqual(['x00000000001', 'y00000000001']);
    expect(list.survivors[0]).toEqual({
      id: 'x00000000001',
      status: 'Survived',
      mutator: 'EqualityOperator.GreaterThanBoundary',
      codeUnit: 'ZCL_X=>RUN',
      file: 'src/zcl_x.clas.abap',
      line: 3,
      column: 13,
      endLine: 3,
      original: ['    IF iv_a > iv_b.'],
      mutated: ['    IF iv_a >= iv_b.'],
      replacement: '>=',
      coveredBy: [
        { id: 't1', name: 'ZCL_X: ltc_x->greater', file: 'src/zcl_x.clas.testclasses.abap', line: 9 },
        { id: 't2', name: 'ZCL_X: ltc_x->equal', file: 'src/zcl_x.clas.testclasses.abap' },
      ],
    });
    expect(list.survivors[1]).toMatchObject({ status: 'NoCoverage', coveredBy: [], mutated: ['    rv = 3.'] });
  });

  it('takes other statuses and another report file', () => {
    const dir = project(REPORT, 'ci/abap.json');
    const list = listSurvivors({ projectDir: dir, reportFile: 'ci/abap.json', statuses: ['Killed'] });
    expect(list.survivors.map((s) => s.id)).toEqual(['x00000000002']);
    expect(list.survivors[0]!.mutated).toEqual(['']);
  });

  it('takes statuses in any case and rejects unknown ones instead of listing nothing', () => {
    const list = (statuses: string[]) =>
      listSurvivors({ projectDir: project(), statuses }).survivors.map((s) => s.status);
    expect(list(['survived', 'NOCOVERAGE'])).toEqual(['Survived', 'NoCoverage']);
    expect(() => list(['Survived', 'alive', 'dead'])).toThrow(
      'Unknown mutant status: alive, dead. Possible: Killed, Survived, NoCoverage,',
    );
    expect(() => list([])).toThrow('No mutant status given. Possible: Killed,');
  });

  it('explains how to get a report when there is none', () => {
    expect(() => listSurvivors({ projectDir: project(null) })).toThrow(
      /reports\/mutation\/mutation\.json not found: run "stryker-abap run" with the reporter "abap-json" first/,
    );
  });

  it('formats the list like abap-clear-text, with tests and their place', () => {
    expect(formatSurvivors(listSurvivors({ projectDir: project() }))).toBe(
      [
        '[Survived] EqualityOperator.GreaterThanBoundary in ZCL_X=>RUN (x00000000001)',
        'src/zcl_x.clas.abap:3:13',
        '-       IF iv_a > iv_b.',
        '+       IF iv_a >= iv_b.',
        'Covered by 2 test(s):',
        '  ZCL_X: ltc_x->greater (src/zcl_x.clas.testclasses.abap:9)',
        '  ZCL_X: ltc_x->equal (src/zcl_x.clas.testclasses.abap)',
        '',
        '[NoCoverage] AbapNumericLiteral.NumberIncrement in ZCL_Y=>GO (y00000000001)',
        'src/zcl_y.clas.abap:3:10',
        '-       rv = 2.',
        '+       rv = 3.',
        'Covered by no test',
        '',
        '2 of 3 mutant(s) listed (1 survived, 1 without coverage), from reports/mutation/mutation.json',
        '',
      ].join('\n'),
    );
  });

  it('prints JSON with --json, also without a config file', async () => {
    const dir = project();
    let out = '';
    await createProgram({ cwd: dir, write: (t) => (out += t) }).parseAsync([
      'node',
      'stryker-abap',
      'survivors',
      '--json',
    ]);
    const parsed = JSON.parse(out) as { survivors: { id: string }[] };
    expect(parsed.survivors.map((s) => s.id)).toEqual(['x00000000001', 'y00000000001']);
    out = '';
    await createProgram({ cwd: dir, write: (t) => (out += t) }).parseAsync([
      'node',
      'stryker-abap',
      'survivors',
      '--status',
      'Killed, Survived',
    ]);
    expect(out).toContain('[Killed] BlockStatement.IfBodyRemoval');
    expect(out).toContain('[Survived] EqualityOperator.GreaterThanBoundary');
    expect(out).not.toContain('NoCoverage');
  });
});

describe('stryker-abap install-skill', () => {
  it('comes with the skill abap-survivor-analysis and its reference', () => {
    expect(bundledSkills()).toEqual(['abap-survivor-analysis']);
    const skill = readFileSync(path.join(SKILLS_DIR, 'abap-survivor-analysis', 'SKILL.md'), 'utf8');
    expect(skill).toMatch(/^---\nname: abap-survivor-analysis\ndescription: .+\n---\n/);
    expect(skill).toContain('npx stryker-abap survivors --json');
    expect(skill).toContain('references/kill-patterns.md');
    expect(existsSync(path.join(SKILLS_DIR, 'abap-survivor-analysis', 'references', 'kill-patterns.md'))).toBe(true);
  });

  it('has a kill pattern for every built-in mutator group and names no group or operator that does not exist', () => {
    const patterns = readFileSync(path.join(SKILLS_DIR, 'abap-survivor-analysis/references/kill-patterns.md'), 'utf8');
    const documented = [...patterns.matchAll(/\*\*([A-Z][A-Za-z]+)\*\*/g)].map((m) => m[1]!);
    // A new group fails here: describe in kill-patterns.md why its mutants survive and how to kill them
    expect([...new Set(documented)].sort()).toEqual(builtinMutators.map((m) => m.name).sort());

    const operators = new Set(builtinMutators.flatMap((m) => (m.operators ?? []).map((o) => `${m.name}.${o}`)));
    const named = [...patterns.matchAll(/`([A-Z][A-Za-z]+\.[A-Z][A-Za-z]+)`/g)].map((m) => m[1]!);
    expect(named.filter((name) => name !== 'Group.Operator' && !operators.has(name))).toEqual([]);
  });

  it('is found by npx skills through skills.sh.json at the repository root', () => {
    const root = path.resolve(SKILLS_DIR, '..', '..', '..');
    const config = JSON.parse(readFileSync(path.join(root, 'skills.sh.json'), 'utf8')) as { paths: string[] };
    expect(config.paths.map((p) => path.resolve(root, p))).toContain(path.resolve(SKILLS_DIR));
  });

  it('copies the skills to .claude/skills, refuses to overwrite without force', async () => {
    const dir = project(null);
    let out = '';
    await createProgram({ cwd: dir, write: (t) => (out += t) }).parseAsync(['node', 'stryker-abap', 'install-skill']);
    expect(out).toBe(`stryker-abap: skill copied to ${path.join('.claude', 'skills', 'abap-survivor-analysis')}\n`);
    const target = path.join(dir, '.claude', 'skills', 'abap-survivor-analysis');
    expect(readFileSync(path.join(target, 'SKILL.md'), 'utf8')).toBe(
      readFileSync(path.join(SKILLS_DIR, 'abap-survivor-analysis', 'SKILL.md'), 'utf8'),
    );
    expect(existsSync(path.join(target, 'references', 'kill-patterns.md'))).toBe(true);

    expect(() => installSkills({ projectDir: dir })).toThrow(/exists already; --force overwrites it/);
    writeFileSync(path.join(target, 'SKILL.md'), 'old');
    expect(installSkills({ projectDir: dir, force: true })).toEqual([
      path.join('.claude', 'skills', 'abap-survivor-analysis'),
    ]);
    expect(readFileSync(path.join(target, 'SKILL.md'), 'utf8')).not.toBe('old');
  });

  it('copies into another folder and rejects unknown names', () => {
    const dir = project(null);
    expect(installSkills({ projectDir: dir, target: 'ai/skills', names: ['abap-survivor-analysis'] })).toEqual([
      path.join('ai', 'skills', 'abap-survivor-analysis'),
    ]);
    expect(() => installSkills({ projectDir: dir, names: ['nope'] })).toThrow(
      'Unknown skill(s): nope; available: abap-survivor-analysis',
    );
  });
});
