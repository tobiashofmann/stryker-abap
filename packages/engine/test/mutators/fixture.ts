// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { fileURLToPath } from 'node:url';
import {
  AbapProject,
  MutatorFilter,
  MutatorRegistry,
  builtinMutators,
  findMutations,
  type FoundMutation,
  type SourceRange,
} from '@abap/stryker-engine';

export const FIXTURE_DIR = fileURLToPath(new URL('../../../../fixtures/mutation-targets', import.meta.url));
export const FIXTURE_CLASS_FILE = 'zcl_mutation_targets.clas.abap';

let project: Promise<AbapProject> | undefined;

/** The fixture project (class, test include and DDIC stubs), parsed once per test file. */
export function fixtureProject(): Promise<AbapProject> {
  project ??= AbapProject.load(FIXTURE_DIR);
  return project;
}

const byGroup = new Map<string, FoundMutation[]>();

/** All mutations of one group in the fixture, with every operator switched on. */
export async function mutationsOfGroup(group: string): Promise<FoundMutation[]> {
  const cached = byGroup.get(group);
  if (cached !== undefined) {
    return cached;
  }
  const mutator = builtinMutators.find((m) => m.name === group);
  if (mutator === undefined) {
    throw new Error(`Unknown group ${group}`);
  }
  const found = findMutations(await fixtureProject(), {
    registry: new MutatorRegistry([mutator]),
    filter: MutatorFilter.everything(),
  });
  byGroup.set(group, found);
  return found;
}

/** Range of `METHOD name. … ENDMETHOD.` in the fixture class. */
export async function methodRange(method: string): Promise<SourceRange> {
  const statements = [...(await fixtureProject()).statements()].filter((s) => s.file.endsWith(FIXTURE_CLASS_FILE));
  const start = statements.findIndex(
    (s) =>
      s.type === 'MethodImplementation' &&
      s.text.toUpperCase().replace(/\s+/g, ' ') === `METHOD ${method.toUpperCase()}.`,
  );
  const end = statements.findIndex((s, i) => i > start && s.type === 'EndMethod');
  const first = statements[start];
  const last = statements[end];
  if (start === -1 || first === undefined || last === undefined) {
    throw new Error(`Method ${method} not found in the fixture`);
  }
  return { start: first.range.start, end: last.range.end };
}

const before = (a: SourceRange['start'], b: SourceRange['start']) =>
  a.line < b.line || (a.line === b.line && a.column <= b.column);

export function isWithin(inner: SourceRange, outer: SourceRange): boolean {
  return before(outer.start, inner.start) && before(inner.end, outer.end);
}

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim();

/** `Operator: original -> replacement`, white space collapsed, as in expected-table1.ts. */
export function describeMutation(m: FoundMutation): string {
  return `${m.operator}: ${collapse(m.original)} -> ${collapse(m.replacement)}`;
}

/** Mutations of the group inside the method, described. */
export async function mutationsInMethod(group: string, method: string): Promise<string[]> {
  const range = await methodRange(method);
  return (await mutationsOfGroup(group))
    .filter((m) => m.file.endsWith(FIXTURE_CLASS_FILE) && isWithin(m.range, range))
    .map(describeMutation);
}
