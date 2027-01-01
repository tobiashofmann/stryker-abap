// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { pruneIncrementalReport } from '@abap/stryker-pipeline';

const root = mkdtempSync(path.join(tmpdir(), 'stryker-abap-incremental-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const SOURCE = [
  'export async function run() {',
  '  if (true /*stryker-abap:aaaaaaaaaaaa*/) {',
  '  } else if (true /*stryker-abap:bbbbbbbbbbbb*/) {',
  '  }',
  '  const x = true;',
  '}',
].join('\n');

/** Stryker's locations: 1-based lines and columns, end exclusive. */
const at = (line: number, start: number) => ({
  start: { line, column: start },
  end: { line, column: start + 4 },
});

function reportFile(): string {
  const file = path.join(root, `incremental-${Math.random().toString(16).slice(2)}.json`);
  const report = {
    schemaVersion: '2',
    files: {
      '.stryker-abap/output/project/zcl_x.clas.mjs': {
        language: 'javascript',
        source: SOURCE,
        mutants: [
          { id: '1', mutatorName: 'BooleanLiteral', replacement: 'false', status: 'Killed', location: at(2, 7) },
          { id: '2', mutatorName: 'BooleanLiteral', replacement: 'false', status: 'Survived', location: at(3, 14) },
          { id: '3', mutatorName: 'BooleanLiteral', replacement: 'false', status: 'Ignored', location: at(5, 13) },
          {
            id: '4',
            mutatorName: 'ConditionalExpression',
            replacement: 'false',
            status: 'Ignored',
            location: at(2, 7),
          },
        ],
      },
    },
  };
  writeFileSync(file, JSON.stringify(report));
  return file;
}

const idsIn = (file: string) =>
  (JSON.parse(readFileSync(file, 'utf8')) as { files: Record<string, { mutants: { id: string }[] }> }).files[
    '.stryker-abap/output/project/zcl_x.clas.mjs'
  ]!.mutants.map((m) => m.id);

describe('pruneIncrementalReport', () => {
  it('drops the results of switch points whose ABAP mutant no longer exists', async () => {
    const file = reportFile();
    expect(await pruneIncrementalReport(file, new Set(['aaaaaaaaaaaa', 'cccccccccccc']))).toBe(1);
    // bbbbbbbbbbbb is gone; a literal without marker and other mutators stay
    expect(idsIn(file)).toEqual(['1', '3', '4']);
  });

  it('keeps everything when all mutants still exist, and leaves the file as it is', async () => {
    const file = reportFile();
    const before = readFileSync(file, 'utf8');
    expect(await pruneIncrementalReport(file, new Set(['aaaaaaaaaaaa', 'bbbbbbbbbbbb']))).toBe(0);
    expect(readFileSync(file, 'utf8')).toBe(before);
  });

  it.each(['{"files": {"a.mjs": {"sour', '', 'null', '{}', '{"files": null}'])(
    'names a damaged file and leaves it alone: %s',
    async (content) => {
      const file = path.join(root, 'damaged.json');
      writeFileSync(file, content);
      await expect(pruneIncrementalReport(file, new Set())).rejects.toThrow(
        `The incremental file ${file} is damaged, e.g. by a run that was stopped while writing it. Delete it`,
      );
      expect(readFileSync(file, 'utf8')).toBe(content);
    },
  );

  it('does nothing without an incremental file', async () => {
    expect(await pruneIncrementalReport(path.join(root, 'missing.json'), new Set())).toBe(0);
  });
});
