// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * The parallel variant check (generateSchemataAsync) gives the same result as the check in one thread. The worker
 * script exists only in the build output, so this test loads the built engine (`npm run build`), not its sources.
 */

type Engine = typeof import('@abap/stryker-engine');
type VariantCheck = typeof import('../src/schemata/variant-check.js');

const DIST = fileURLToPath(new URL('../dist/index.js', import.meta.url));
const DIST_VARIANT_CHECK = fileURLToPath(new URL('../dist/schemata/variant-check.js', import.meta.url));
const FIXTURE_DIR = fileURLToPath(new URL('../../../fixtures/mutation-targets', import.meta.url));
const ABAP_LIB_DIR = fileURLToPath(new URL('../../abap-lib/abap', import.meta.url));

let engine: Engine;
let variantCheck: VariantCheck;

beforeAll(async () => {
  if (!existsSync(DIST)) {
    throw new Error('packages/engine/dist is missing: run npm run build');
  }
  engine = (await import(DIST)) as Engine;
  variantCheck = (await import(DIST_VARIANT_CHECK)) as VariantCheck;
});

describe('parallel variant check', () => {
  it('builds the same schemata, mutants and compile errors with 4 worker threads as in one thread', async () => {
    const files = [...(await engine.loadAbapGitFiles(FIXTURE_DIR)), ...(await engine.loadAbapGitFiles(ABAP_LIB_DIR))];
    const project = engine.AbapProject.fromFiles(files);
    const mutations = engine.findMutations(project, { filter: engine.MutatorFilter.everything() });
    // The built engine finds its worker script: with 4 requested, 4 threads check the variants
    expect(engine.variantWorkers(mutations.length, 4)).toBe(4);

    const parallel = await engine.generateSchemataAsync(project, mutations, { workers: 4, checkVariants: true });
    const single = await engine.generateSchemataAsync(project, mutations, { workers: 1, checkVariants: true });

    expect(parallel.mutants.length).toBeGreaterThan(800);
    expect(parallel.checkedVariants).toBe(mutations.length);
    expect(parallel).toEqual(single);
  });

  it('puts the issues of each variant at its own position, also with invalid variants spread over the batches', async () => {
    const files = [...(await engine.loadAbapGitFiles(FIXTURE_DIR)), ...(await engine.loadAbapGitFiles(ABAP_LIB_DIR))];
    const file = files.find((f) => f.path.endsWith('zcl_mutation_targets.clas.abap'))!;
    // 200 variants before the ENDMETHODs of the class, in turn: every 7th gets a statement abaplint does not know
    const ends = [...file.content.matchAll(/^\s*ENDMETHOD\./gim)].map((m) => m.index);
    const invalid = (i: number) => i % 7 === 3;
    const tasks = Array.from({ length: 200 }, (_, i) => ends[i % ends.length]!).map((at, i) => ({
      type: 'CLAS',
      name: 'ZCL_MUTATION_TARGETS',
      path: file.path,
      start: at,
      end: at,
      insert: invalid(i) ? `    xyz zzz.\n` : `    " variant ${String(i)}\n`,
    }));
    const bases = { [file.path]: file.content };

    const parallel = await variantCheck.checkVariantsInWorkers({ files, dependencies: [], bases, tasks }, 4);
    const single = variantCheck.checkVariants(new variantCheck.Validator(files, []), bases, tasks);

    expect(tasks).toHaveLength(200);
    expect(parallel).toEqual(single);
    expect(parallel.flatMap((issues, i) => (issues.length > 0 ? [i] : []))).toEqual(
      tasks.flatMap((_, i) => (invalid(i) ? [i] : [])),
    );
  });
});
