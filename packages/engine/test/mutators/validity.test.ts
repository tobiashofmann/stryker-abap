// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { AbapProject, MutatorFilter, findMutations, loadAbapGitFiles, type FoundMutation } from '@abap/stryker-engine';
import { FIXTURE_DIR } from './fixture.js';

/** Replaces the range of the mutation in the source text (lines and columns 1-based, end exclusive). */
export function applyMutation(source: string, m: FoundMutation): string {
  const lines = source.split('\n');
  const offset = (line: number, column: number) =>
    lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0) + column - 1;
  const start = offset(m.range.start.line, m.range.start.column);
  const end = offset(m.range.end.line, m.range.end.column);
  return source.slice(0, start) + m.replacement + source.slice(end);
}

const issueKeys = (project: AbapProject) =>
  project
    .parserIssues()
    .map((i) => `${i.getKey()} ${i.getMessage()}`)
    .sort();

describe('every mutation of the fixture', () => {
  it('still parses and passes the syntax check (no new abaplint issues)', { timeout: 600_000 }, async () => {
    // The test include is left out: it is not mutated, and the syntax check of the class does not need it
    const files = (await loadAbapGitFiles(FIXTURE_DIR)).filter((f) => !f.path.endsWith('.testclasses.abap'));
    const project = AbapProject.fromFiles(files);
    const baseline = issueKeys(project);
    // The baseline must be clean, or its errors would count for the mutations
    expect(baseline).toEqual([]);
    const mutations = findMutations(project, { filter: MutatorFilter.everything() });
    const failures: string[] = [];
    for (const m of mutations) {
      const mutated = files.map((f) => (f.path === m.file ? { ...f, content: applyMutation(f.content, m) } : f));
      const issues = issueKeys(AbapProject.fromFiles(mutated)).filter((i) => !baseline.includes(i));
      if (issues.length > 0) {
        failures.push(
          `${m.file}:${m.range.start.line} ${m.mutatorName}.${m.operator} ${m.original} -> ${m.replacement}: ${issues.join('; ')}`,
        );
      }
    }
    expect(mutations.length).toBeGreaterThan(0);
    expect(failures).toEqual([]);
  });

  it.each([
    ['a parser error', 'ArithmeticOperator', ') ('],
    ['an unknown identifier', 'BooleanLiteral', 'zz_unknown_constant'],
  ])('would notice %s', async (_, group, replacement) => {
    const files = (await loadAbapGitFiles(FIXTURE_DIR)).filter((f) => !f.path.endsWith('.testclasses.abap'));
    const [valid] = findMutations(AbapProject.fromFiles(files), { filter: MutatorFilter.everything() }).filter(
      (m) => m.mutatorName === group,
    );
    expect(valid).toBeDefined();
    const broken = { ...valid!, replacement };
    const mutated = files.map((f) =>
      f.path === broken.file ? { ...f, content: applyMutation(f.content, broken) } : f,
    );
    expect(issueKeys(AbapProject.fromFiles(mutated))).not.toEqual([]);
  });
});
