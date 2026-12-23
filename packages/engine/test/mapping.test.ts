// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  MAPPING_VERSION,
  readMapping,
  toMappedCompileError,
  toMappedMutant,
  writeMapping,
  type IdentifiedMutation,
  type MutantMapping,
} from '@abap/stryker-engine';

const mapping: MutantMapping = {
  version: MAPPING_VERSION,
  mutants: [
    {
      id: 'abcd43781943',
      file: 'src/zcl_x.clas.abap',
      objectType: 'CLAS',
      objectName: 'ZCL_X',
      codeUnit: 'ZCL_X=>RUN',
      mutatorName: 'ArithmeticOperator',
      operator: 'AdditionNegation',
      scope: 'statement',
      range: { start: { line: 10, column: 20 }, end: { line: 10, column: 21 } },
      statementRange: { start: { line: 10, column: 5 }, end: { line: 10, column: 16 } },
      original: '+',
      replacement: '-',
      js: { file: 'output/project/zcl_x.clas.mjs', line: 387, column: 8 },
    },
  ],
  compileErrors: [],
  ignored: [],
};

describe('mapping file', () => {
  it('reads what was written, creating the folders, as JSON with a final line break', async () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'stryker-abap-mapping-')), 'a', 'b', 'mapping.json');
    await writeMapping(file, mapping);
    expect(await readMapping(file)).toEqual(mapping);
    expect(readFileSync(file, 'utf8')).toMatch(/^\{\n {2}"version": 3,[\s\S]*\}\n$/);
  });

  it('keeps only the reported fields of a mutation', () => {
    const { js, ...mapped } = mapping.mutants[0]!;
    expect(js.line).toBe(387);
    const mutation: IdentifiedMutation = { ...mapped, extra: 'dropped' } as IdentifiedMutation;
    expect(toMappedMutant(mutation)).toEqual(mapped);
    expect(toMappedCompileError({ ...mutation, reason: 'check_syntax x' })).toEqual({
      ...mapped,
      reason: 'check_syntax x',
    });
  });

  it('refuses another version', async () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'stryker-abap-mapping-')), 'mapping.json');
    writeFileSync(file, JSON.stringify({ ...mapping, version: 1 }));
    await expect(readMapping(file)).rejects.toThrow(/mapping version 1, expected 3/);
  });
});
