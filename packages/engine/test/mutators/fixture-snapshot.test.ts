// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { MutatorFilter, findMutations } from '@abap/stryker-engine';
import { describeMutation, fixtureProject } from './fixture.js';

describe('all mutators on the fixture', () => {
  it('match the reviewed snapshot (one line per mutation, regression guard)', async () => {
    const found = findMutations(await fixtureProject(), { filter: MutatorFilter.everything() });
    const lines = found.map(
      (m) =>
        `${m.file}:${m.range.start.line}:${m.range.start.column} [${m.scope}] ${m.mutatorName}.${describeMutation(m)}`,
    );
    await expect(lines.join('\n') + '\n').toMatchFileSnapshot('__snapshots__/fixture-mutations.txt');
  });

  it('contain no two mutations with the same file, range and replacement', async () => {
    const found = findMutations(await fixtureProject(), { filter: MutatorFilter.everything() });
    const keys = found.map(
      (m) =>
        `${m.file} ${m.range.start.line}:${m.range.start.column}-${m.range.end.line}:${m.range.end.column} ${m.replacement}`,
    );
    expect(keys.length - new Set(keys).size).toBe(0);
  });
});
