// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { expectedTable1, notApplicableRows } from './expected-table1.js';
import { expectedRegex } from './expected-regex.js';
import { mutationsInMethod } from './fixture.js';

const sorted = (list: readonly string[]) => [...list].sort();

describe('table 1 of mutator_mapping.md', () => {
  it('covers every applicable row 1–91', () => {
    const covered = new Set([...expectedTable1, ...expectedRegex].flatMap((e) => e.rows));
    const missing = Array.from({ length: 91 }, (_, i) => i + 1).filter(
      (row) => !covered.has(row) && !notApplicableRows.includes(row),
    );
    expect(missing).toEqual([]);
  });

  describe.each(
    [...expectedTable1, ...expectedRegex].map((e) => [`${e.rows.join(', ')}: ${e.group} in ${e.method}`, e] as const),
  )('row %s', (_, entry) => {
    it('produces exactly the expected mutations', async () => {
      expect(sorted(await mutationsInMethod(entry.group, entry.method))).toEqual(sorted(entry.mutations));
    });
  });
});
