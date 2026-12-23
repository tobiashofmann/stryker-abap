// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, vi } from 'vitest';
import { identifyMutations, type FoundMutation } from '@abap/stryker-engine';

const removal: FoundMutation = {
  operator: 'IfBodyRemoval',
  range: { start: { line: 10, column: 7 }, end: { line: 12, column: 15 } },
  replacement: '',
  scope: 'statement',
  mutatorName: 'BlockStatement',
  objectType: 'CLAS',
  objectName: 'ZCL_X',
  file: 'src/zcl_x.clas.abap',
  original: 'rv = 1.\n      rv = 2.',
  codeUnit: 'ZCL_X=>RUN',
  statement: 'IF iv > 1 .',
};

describe('identifyMutations: the ID format', () => {
  // These values must not change between releases: Stryker's incremental mode and stored reports refer to them
  it('keeps the IDs of the released key format', () => {
    expect(identifyMutations([removal, removal]).map((m) => m.id)).toEqual(['3964b4f7add5', '61ebca25900c']);
  });

  it('ignores line, column, file and whitespace, but not the text', () => {
    const [id] = identifyMutations([removal]).map((m) => m.id);
    const moved = {
      ...removal,
      file: 'other/zcl_x.clas.abap',
      range: { ...removal.range, start: { line: 99, column: 1 } },
    };
    expect(identifyMutations([moved])[0]!.id).toBe(id);
    expect(identifyMutations([{ ...removal, original: '  rv = 1.  rv = 2. ' }])[0]!.id).toBe(id);
    expect(identifyMutations([{ ...removal, original: 'rv = 1. rv = 3.' }])[0]!.id).not.toBe(id);
    expect(identifyMutations([{ ...removal, replacement: 'x' }])[0]!.id).not.toBe(id);
    expect(identifyMutations([{ ...removal, operator: 'ElseBodyRemoval' }])[0]!.id).not.toBe(id);
    expect(identifyMutations([{ ...removal, codeUnit: 'ZCL_X=>OTHER' }])[0]!.id).not.toBe(id);
  });

  it('numbers repeated keys 0, 1, 2 …', () => {
    const ids = identifyMutations([removal, removal, removal]).map((m) => m.id);
    expect(new Set(ids).size).toBe(3);
    expect(ids.slice(0, 2)).toEqual(identifyMutations([removal, removal]).map((m) => m.id));
  });
});

describe('identifyMutations: collisions', () => {
  it('refuses two mutants with the same ID', async () => {
    vi.resetModules();
    vi.doMock('node:crypto', () => ({
      createHash: () => ({ update: () => ({ digest: () => '000000000000ffff' }) }),
    }));
    const { identifyMutations: identify } = await import('../../src/schemata/mutant-id.js');
    expect(() => identify([removal, { ...removal, operator: 'ElseBodyRemoval' }])).toThrow(
      'Mutant ID 000000000000 is the same for "CLAS | ZCL_X | ZCL_X=>RUN | BlockStatement.IfBodyRemoval | IF iv > 1 . | rv = 1. rv = 2. |  | 0" and "CLAS | ZCL_X | ZCL_X=>RUN | BlockStatement.ElseBodyRemoval | IF iv > 1 . | rv = 1. rv = 2. |  | 0"',
    );
    vi.doUnmock('node:crypto');
  });
});
