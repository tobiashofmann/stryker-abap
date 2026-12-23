// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { SourcePosition } from '../source.js';

/** Version of the test list format; readers refuse other versions. */
export const TEST_LIST_VERSION = 2;

/** Name of the test list in the output folder (`.stryker-abap/tests.json`). */
export const TEST_LIST_FILE = 'tests.json';

/** A local test class of one ABAP object, as the transpiler generates it. */
export interface TestClass {
  /** ABAP object, upper case, e.g. `ZCL_MUTATION_TARGETS` */
  readonly objectName: string;
  /** Local test class as the transpiled module exports it, e.g. `ltc_side_effects` */
  readonly localClass: string;
  /** Module with the test class, relative to the output folder (`output/project/….testclasses.mjs`) */
  readonly file: string;
  /** `HARMLESS`, `DANGEROUS` or `CRITICAL` */
  readonly riskLevel?: string;
  /** Test methods in source order; skipped ones (transpiler configuration) are left out */
  readonly methods: readonly string[];
  /** Where the class is in the ABAP source, for the test files of the report; missing if abaplint did not find it */
  readonly source?: TestClassSource;
}

export interface TestClassSource {
  /** ABAP file with the class, relative to the project root, e.g. `src/zcl_x.clas.testclasses.abap` */
  readonly file: string;
  /** Position of each test method's name after `METHOD`, by method name as in {@link TestClass.methods} */
  readonly methods: Readonly<Record<string, SourcePosition>>;
}

/** The ABAP Unit tests of the mutated objects only: not those of open-abap or of `dependencyDirs`. */
export interface TestList {
  readonly version: typeof TEST_LIST_VERSION;
  readonly classes: readonly TestClass[];
}

/** Test id and display name in one: `OBJECT: localclass->method`, the form `--filter` of the transpiler uses. */
export function testIdOf(testClass: Pick<TestClass, 'objectName' | 'localClass'>, method: string): string {
  return `${testClass.objectName}: ${testClass.localClass}->${method}`;
}

export async function writeTestList(file: string, list: TestList): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(list, null, 2) + '\n');
}

export async function readTestList(file: string): Promise<TestList> {
  const list = JSON.parse(await readFile(file, 'utf8')) as { version?: unknown };
  if (list.version !== TEST_LIST_VERSION) {
    throw new Error(`${file}: test list version ${String(list.version)}, expected ${TEST_LIST_VERSION}`);
  }
  return list as TestList;
}
