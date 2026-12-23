// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

/** A position in a source map: generated line and column (0-based) to a source file, line and column (0-based). */
export interface Mapping {
  readonly generatedLine: number;
  readonly generatedColumn: number;
  readonly source: number;
  readonly sourceLine: number;
  readonly sourceColumn: number;
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** The values of one Base64 VLQ segment of a source map. */
export function decodeVlq(segment: string): number[] {
  const values: number[] = [];
  let value = 0;
  let shift = 0;
  for (const char of segment) {
    const digit = BASE64.indexOf(char);
    if (digit < 0) {
      throw new Error(`Invalid Base64 VLQ character "${char}" in "${segment}"`);
    }
    value += (digit & 31) << shift;
    if ((digit & 32) !== 0) {
      shift += 5;
    } else {
      values.push((value & 1) === 1 ? -(value >> 1) : value >> 1);
      value = 0;
      shift = 0;
    }
  }
  return values;
}

/** The mappings of a source map (version 3) with a source, in order; segments without a source are left out. */
export function decodeMappings(mappings: string): Mapping[] {
  const result: Mapping[] = [];
  let source = 0;
  let sourceLine = 0;
  let sourceColumn = 0;
  mappings.split(';').forEach((line, generatedLine) => {
    let generatedColumn = 0;
    for (const segment of line.split(',')) {
      if (segment === '') {
        continue;
      }
      const values = decodeVlq(segment);
      generatedColumn += values[0]!;
      if (values.length >= 4) {
        source += values[1]!;
        sourceLine += values[2]!;
        sourceColumn += values[3]!;
        result.push({ generatedLine, generatedColumn, source, sourceLine, sourceColumn });
      }
    }
  });
  return result;
}
