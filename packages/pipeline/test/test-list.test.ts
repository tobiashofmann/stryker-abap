// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { collectTests } from '@abap/stryker-pipeline';

/** The beginning of an index.mjs as transpiler-cli 2.15.6 writes it (shortened). */
const INDEX = `/* eslint-disable curly */
import "./init.mjs";

function getData() {
  const ret = [];
  ret.push({objectName: "/UI2/CL_JSON",
            localClass: "ltcl_serialize",
            methods: [{"name":"structure_integer","skip":false}],
            riskLevel: "HARMLESS",
            filename: "./project/%23ui2%23cl_json.clas.testclasses.mjs"});
  ret.push({objectName: "ZCL_MUTATION_TARGETS",
            localClass: "ltc_arith",
            methods: [{"name":"arith_addition","skip":false},{"name":"skipped","skip":true}],
            riskLevel: "HARMLESS",
            filename: "./project/zcl_mutation_targets.clas.testclasses.mjs"});
  ret.push({objectName: "ZCL_MUTATION_TARGETS",
            localClass: "ltc_only_skipped",
            methods: [{"name":"skipped","skip":true}],
            riskLevel: "CRITICAL",
            filename: "./project/zcl_mutation_targets.clas.testclasses.mjs"});
  return ret;
}

async function run() {
  throw new Error("must not run");
}
run();
`;

const root = mkdtempSync(path.join(tmpdir(), 'test-list-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

function outputWith(index: string): string {
  const dir = path.join(root, `case-${Math.random().toString(16).slice(2)}`, 'output');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'index.mjs'), index);
  return dir;
}

describe('collectTests', () => {
  it('keeps the test classes of the given objects, without skipped methods, without running index.mjs', async () => {
    const list = await collectTests(outputWith(INDEX), new Set(['ZCL_MUTATION_TARGETS']));
    expect(list).toEqual({
      version: 2,
      classes: [
        {
          objectName: 'ZCL_MUTATION_TARGETS',
          localClass: 'ltc_arith',
          file: 'output/project/zcl_mutation_targets.clas.testclasses.mjs',
          riskLevel: 'HARMLESS',
          methods: ['arith_addition'],
        },
      ],
    });
  });

  it('adds the ABAP file and the method positions of the class, matched case-insensitively', async () => {
    const list = await collectTests(outputWith(INDEX), new Set(['ZCL_MUTATION_TARGETS']), [
      {
        objectType: 'CLAS',
        objectName: 'ZCL_MUTATION_TARGETS',
        localClass: 'ltc_arith',
        file: 'src/zcl_mutation_targets.clas.testclasses.abap',
        methods: { arith_addition: { line: 12, column: 12 }, helper: { line: 20, column: 12 } },
      },
      {
        objectType: 'CLAS',
        objectName: 'ZCL_OTHER',
        localClass: 'ltc_arith',
        file: 'src/zcl_other.clas.testclasses.abap',
        methods: {},
      },
    ]);
    expect(list.classes[0]?.source).toEqual({
      file: 'src/zcl_mutation_targets.clas.testclasses.abap',
      methods: { arith_addition: { line: 12, column: 12 } },
    });
  });

  it('leaves the source out for a class abaplint did not find', async () => {
    const list = await collectTests(outputWith(INDEX), new Set(['ZCL_MUTATION_TARGETS']), []);
    expect(list.classes[0]).not.toHaveProperty('source');
  });

  it('decodes namespaced file names', async () => {
    const list = await collectTests(outputWith(INDEX), new Set(['/UI2/CL_JSON']));
    expect(list.classes.map((c) => c.file)).toEqual(['output/project/#ui2#cl_json.clas.testclasses.mjs']);
  });

  it('fails clearly when the generated runner changed', async () => {
    await expect(collectTests(outputWith('export {};'), new Set())).rejects.toThrow('getData() not found');
    await expect(
      collectTests(outputWith('function getData() { return 1; }\nasync function run() {}'), new Set()),
    ).rejects.toThrow('did not return a list');
  });
});
