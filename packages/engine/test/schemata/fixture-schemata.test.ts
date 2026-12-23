// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AbapProject, MutatorFilter, findMutations, generateSchemata, loadAbapGitFiles } from '@abap/stryker-engine';
import { FIXTURE_CLASS_FILE, FIXTURE_DIR } from '../mutators/fixture.js';

const ABAP_LIB_DIR = fileURLToPath(new URL('../../../abap-lib/abap', import.meta.url));

describe('schemata of the fixture (all operators)', () => {
  it(
    'builds every mutation in, stays free of syntax errors and matches the reviewed snapshot',
    { timeout: 600_000 },
    async () => {
      const files = [...(await loadAbapGitFiles(FIXTURE_DIR)), ...(await loadAbapGitFiles(ABAP_LIB_DIR))];
      const project = AbapProject.fromFiles(files);
      const mutations = findMutations(project, { filter: MutatorFilter.everything() });
      const result = generateSchemata(project, mutations);

      expect(result.compileErrors).toEqual([]);
      expect(result.mutants).toHaveLength(mutations.length);
      const schemata = result.files.find((f) => f.path.endsWith(FIXTURE_CLASS_FILE))!.content;
      const switchPoints = [...schemata.matchAll(/zcl_stryker_abap=>original\( '([0-9a-f]{12})' \)/g)].map((m) => m[1]);
      expect(switchPoints.sort()).toEqual(result.mutants.map((m) => m.id).sort());
      expect(AbapProject.fromFiles(result.files).parserIssues()).toEqual([]);
      // Files without mutants are passed through unchanged
      expect(result.files.filter((f) => !f.path.endsWith(FIXTURE_CLASS_FILE))).toEqual(
        files.filter((f) => !f.path.endsWith(FIXTURE_CLASS_FILE)).sort((a, b) => (a.path < b.path ? -1 : 1)),
      );
      await expect(schemata).toMatchFileSnapshot('__snapshots__/zcl_mutation_targets.schemata.abap');
    },
  );
});
