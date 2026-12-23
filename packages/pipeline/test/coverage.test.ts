// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { decodeMappings, decodeVlq, toLcov } from '@abap/stryker-pipeline';
import { AbapProject } from '@abap/stryker-engine';
import { countAt, isFrameStatement } from '../src/coverage.js';

describe('source maps', () => {
  it('decodes Base64 VLQ values', () => {
    expect(decodeVlq('AAAA')).toEqual([0, 0, 0, 0]);
    expect(decodeVlq('AACA')).toEqual([0, 0, 1, 0]);
    expect(decodeVlq('D')).toEqual([-1]);
    // 16 needs a continuation digit
    expect(decodeVlq('gB')).toEqual([16]);
    expect(() => decodeVlq('A*')).toThrow('Invalid Base64 VLQ character');
  });

  it('decodes mappings with relative fields into absolute positions', () => {
    // line 0: col 2 → source 0 line 0 col 0; col 6 → line 1; line 1 (after ;): col 0 → line 2, col 4 without source
    expect(decodeMappings('EAAA,IACA;AACA,I')).toEqual([
      { generatedLine: 0, generatedColumn: 2, source: 0, sourceLine: 0, sourceColumn: 0 },
      { generatedLine: 0, generatedColumn: 6, source: 0, sourceLine: 1, sourceColumn: 0 },
      { generatedLine: 1, generatedColumn: 0, source: 0, sourceLine: 2, sourceColumn: 0 },
    ]);
  });
});

describe('countAt', () => {
  const ranges = [
    { startOffset: 0, endOffset: 100, count: 3 },
    { startOffset: 20, endOffset: 40, count: 0 },
    { startOffset: 25, endOffset: 30, count: 2 },
  ];

  it('takes the innermost range that contains the offset', () => {
    expect(countAt(ranges, 10)).toBe(3);
    expect(countAt(ranges, 22)).toBe(0);
    expect(countAt(ranges, 27)).toBe(2);
    expect(countAt(ranges, 40)).toBe(3);
    expect(countAt(ranges, 100)).toBe(0);
  });
});

describe('toLcov', () => {
  it('writes one record per file with lines found and hit', () => {
    expect(
      toLcov([
        {
          file: 'src/zcl_a.clas.abap',
          lines: new Map([
            [3, 2],
            [4, 0],
          ]),
        },
        { file: 'src/zcl_b.clas.abap', lines: new Map([[7, 1]]) },
      ]),
    ).toBe(
      [
        'TN:',
        'SF:src/zcl_a.clas.abap',
        'DA:3,2',
        'DA:4,0',
        'LF:2',
        'LH:1',
        'end_of_record',
        'TN:',
        'SF:src/zcl_b.clas.abap',
        'DA:7,1',
        'LF:1',
        'LH:1',
        'end_of_record',
        '',
      ].join('\n'),
    );
    expect(toLcov([])).toBe('');
  });
});

describe('isFrameStatement', () => {
  it('takes frames and end statements by abaplint class, not variables named like keywords', () => {
    const project = AbapProject.fromFiles([
      {
        path: 'src/zcl_a.clas.abap',
        content: [
          'CLASS zcl_a DEFINITION PUBLIC. PUBLIC SECTION. METHODS run. ENDCLASS.',
          'CLASS zcl_a IMPLEMENTATION.',
          '  METHOD run.',
          '    DATA method TYPE string.',
          '    DATA ending TYPE i.',
          "    method = 'GET'.",
          '    ending = 1.',
          '    IF ending = 1.',
          '    ENDIF.',
          '  ENDMETHOD.',
          'ENDCLASS.',
        ].join('\n'),
      },
    ]);
    const frames = [...project.statements()]
      .filter((s) => s.range.start.line > 1 && isFrameStatement(s.type))
      .map((s) => s.range.start.line);
    expect(frames).toEqual([2, 3, 9, 10, 11]);
  });
});
