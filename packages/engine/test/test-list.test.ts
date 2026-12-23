// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  TEST_LIST_FILE,
  TEST_LIST_VERSION,
  readTestList,
  testIdOf,
  writeTestList,
  type TestList,
} from '@abap/stryker-engine';

const list: TestList = {
  version: TEST_LIST_VERSION,
  classes: [
    { objectName: 'ZCL_X', localClass: 'ltc_x', file: 'output/project/zcl_x.clas.testclasses.mjs', methods: ['a'] },
  ],
};

describe('test list', () => {
  it('is tests.json, written with folders, two-space JSON and a final line break, and read back', async () => {
    expect(TEST_LIST_FILE).toBe('tests.json');
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'test-list-')), 'a', 'b', TEST_LIST_FILE);
    await writeTestList(file, list);
    expect(await readFile(file, 'utf8')).toBe(JSON.stringify(list, null, 2) + '\n');
    expect(await readTestList(file)).toEqual(list);
  });

  it('refuses other versions', async () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'test-list-')), TEST_LIST_FILE);
    writeFileSync(file, JSON.stringify({ ...list, version: 3 }));
    await expect(readTestList(file)).rejects.toThrow(`${file}: test list version 3, expected 2`);
  });

  it('names a test like the transpiler runner does', () => {
    expect(testIdOf({ objectName: 'ZCL_X', localClass: 'ltc_x' }, 'run')).toBe('ZCL_X: ltc_x->run');
  });
});
