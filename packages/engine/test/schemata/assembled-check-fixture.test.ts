// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import {
  AbapProject,
  MutatorFilter,
  findMutations,
  generateSchemata,
  loadAbapGitFiles,
  type FoundMutation,
} from '@abap/stryker-engine';
import { FIXTURE_DIR } from '../mutators/fixture.js';

/**
 * As assembled-check.test.ts, on the whole fixture. A file of its own because it takes about 10 s: the mutation test of the
 * engine leaves it out (vitest.stryker.config.ts).
 */
const ABAP_LIB_DIR = fileURLToPath(new URL('../../../abap-lib/abap', import.meta.url));

function compare(project: AbapProject, mutations: readonly FoundMutation[]) {
  const { checkedVariants, ...fast } = generateSchemata(project, mutations);
  const { checkedVariants: all, ...oracle } = generateSchemata(project, mutations, { checkVariants: true });
  expect(fast).toEqual(oracle);
  return { result: fast, checkedVariants, all };
}

it('finds the same invalid mutants among those of the fixture', { timeout: 600_000 }, async () => {
  const fixture = AbapProject.fromFiles([
    ...(await loadAbapGitFiles(FIXTURE_DIR)),
    ...(await loadAbapGitFiles(ABAP_LIB_DIR)),
  ]);
  const fixtureMutations = findMutations(fixture, { filter: MutatorFilter.everything() });
  // Without broken mutants, no variant is checked on its own
  expect(generateSchemata(fixture, fixtureMutations).checkedVariants).toBe(0);
  const some = fixtureMutations.filter((_, i) => i % 6 === 0);
  const broken = ['zz_unknown', ') (', '', 'zz_a zz_b zz_c'];
  const { result } = compare(
    fixture,
    some.map((m, i) => (i % 9 === 4 ? { ...m, replacement: broken[((i - 4) / 9) % broken.length]! } : m)),
  );
  expect(result.compileErrors.length).toBeGreaterThan(5);
});
