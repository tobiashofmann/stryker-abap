// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { builtinMutators } from '@abap/stryker-engine';
import { expectedTable2, table2Deviations } from './expected-table2.js';
import { mutationsInMethod } from './fixture.js';

const sorted = (list: readonly string[]) => [...list].sort();

describe('table 2 of mutator_mapping.md', () => {
  it('covers every row 92–187', () => {
    const covered = new Set(expectedTable2.flatMap((e) => e.rows));
    const missing = Array.from({ length: 96 }, (_, i) => i + 92).filter((row) => !covered.has(row));
    expect(missing).toEqual([]);
  });

  it('explains only rows of table 2 as deviations', () => {
    const rows = Object.keys(table2Deviations).map(Number);
    expect(rows.filter((row) => row < 92 || row > 187)).toEqual([]);
  });

  it('registers every group of table 2 as origin abap', () => {
    const groups = new Set(expectedTable2.map((e) => e.group));
    // Table 3 has groups that table 2 does not name
    const later = ['AbapAssignment', 'AbapCall', 'AbapClear', 'AbapSqlWrite'];
    const abapGroups = builtinMutators.filter((m) => m.origin === 'abap' && !later.includes(m.name)).map((m) => m.name);
    expect(sorted([...groups])).toEqual(sorted(abapGroups));
    expect(abapGroups).toHaveLength(29);
  });

  it('declares every operator it produces', async () => {
    const undeclared: string[] = [];
    for (const { group, method } of expectedTable2) {
      const declared = builtinMutators.find((m) => m.name === group)?.operators ?? [];
      for (const mutation of await mutationsInMethod(group, method)) {
        const operator = mutation.slice(0, mutation.indexOf(':'));
        if (!declared.includes(operator)) {
          undeclared.push(`${group}.${operator}`);
        }
      }
    }
    expect(undeclared).toEqual([]);
  });

  describe.each(expectedTable2.map((e) => [`${e.rows.join(', ')}: ${e.group} in ${e.method}`, e] as const))(
    'row %s',
    (_, entry) => {
      it('produces exactly the expected mutations', async () => {
        expect(sorted(await mutationsInMethod(entry.group, entry.method))).toEqual(sorted(entry.mutations));
      });
    },
  );
});
