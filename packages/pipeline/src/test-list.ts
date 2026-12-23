// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import {
  TEST_LIST_VERSION,
  type AbapTestClassSource,
  type TestClass,
  type TestClassSource,
  type TestList,
} from '@abap/stryker-engine';

/** An entry of `getData()` in the `index.mjs` the transpiler generates. */
interface GeneratedTestClass {
  readonly objectName: string;
  readonly localClass: string;
  readonly methods: readonly { readonly name: string; readonly skip: boolean }[];
  readonly riskLevel?: string;
  readonly filename: string;
}

/**
 * Reads the test classes from the generated `index.mjs` and keeps those of the given objects (upper case). `sources`
 * (from {@link AbapProject.testClasses}) add where each class and test method is in the ABAP source.
 * With `skipCritical`, classes with `RISK LEVEL CRITICAL` are left out.
 * `getData()` only builds an array of literals; it runs in an empty VM context, `index.mjs` itself is not imported,
 * because importing it starts the test run.
 */
export async function collectTests(
  outputDir: string,
  objectNames: ReadonlySet<string>,
  sources: readonly AbapTestClassSource[] = [],
  skipCritical = false,
): Promise<TestList> {
  const index = path.join(outputDir, 'index.mjs');
  const source = await readFile(index, 'utf8');
  const start = source.indexOf('function getData()');
  const end = source.indexOf('async function run()', start);
  if (start < 0 || end < 0) {
    throw new Error(`${index}: getData() not found, the transpiler output has changed`);
  }
  const generated = vm.runInNewContext(`${source.slice(start, end)}\ngetData();`, {}, { timeout: 5000 }) as
    GeneratedTestClass[] | undefined;
  if (!Array.isArray(generated)) {
    throw new Error(`${index}: getData() did not return a list`);
  }
  const outDirName = path.basename(outputDir);
  const sourceOf = new Map(sources.map((s) => [`${s.objectName}\0${s.localClass}`, s]));
  const classes = generated
    .filter((c) => objectNames.has(c.objectName.toUpperCase()) && !(skipCritical && c.riskLevel === 'CRITICAL'))
    .map((c): TestClass => {
      const methods = c.methods.filter((m) => !m.skip).map((m) => m.name);
      const source = sourceOf.get(`${c.objectName.toUpperCase()}\0${c.localClass.toLowerCase()}`);
      return {
        objectName: c.objectName,
        localClass: c.localClass,
        file: path.posix.join(outDirName, decodeURIComponent(c.filename)),
        ...(c.riskLevel === undefined ? {} : { riskLevel: c.riskLevel }),
        methods,
        ...(source === undefined ? {} : { source: sourceLocations(source, methods) }),
      };
    })
    .filter((c) => c.methods.length > 0);
  return { version: TEST_LIST_VERSION, classes };
}

function sourceLocations(source: AbapTestClassSource, methods: readonly string[]): TestClassSource {
  const positions: Record<string, TestClassSource['methods'][string]> = {};
  for (const method of methods) {
    const position = source.methods[method.toLowerCase()];
    if (position !== undefined) {
      positions[method] = position;
    }
  }
  return { file: source.file, methods: positions };
}
