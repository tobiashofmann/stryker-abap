// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { prepare } from '@abap/stryker-pipeline';

/** A small class with 7.40 syntax (inline declarations, VALUE #); needs no open-abap because it has no unit tests. */
const PROJECT = fileURLToPath(new URL('./downport-project/', import.meta.url));

describe('pipeline with downport', () => {
  it('downports the schemata to 7.02 and keeps every switch point', async () => {
    const result = await prepare({
      projectDir: PROJECT,
      sourceDirs: ['src'],
      outDir: '../../.stryker-abap/e2e-downport',
      downport: true,
      openAbap: false,
      cache: false,
    });
    const abap = await readFile(path.join(result.abapDir, 'src/zcl_dp.clas.abap'), 'utf8');
    expect(result.mapping.compileErrors).toEqual([]);
    expect(result.mapping.mutants.length).toBeGreaterThan(5);
    expect(abap.match(/zcl_stryker_abap=>original\(/g)).toHaveLength(result.mapping.mutants.length);
    // Inline declarations and VALUE # are gone (7.02 has neither), the original branch declares the variables
    expect(abap).not.toMatch(/DATA\(|VALUE #/);
    expect(abap).toContain('DATA lv_offset TYPE i.');
    // The switch class comes without its own unit tests
    expect(existsSync(path.join(result.abapDir, 'stryker-abap-lib/zcl_stryker_abap.clas.abap'))).toBe(true);
    expect(existsSync(path.join(result.abapDir, 'stryker-abap-lib/zcl_stryker_abap.clas.testclasses.abap'))).toBe(
      false,
    );
  });
});
