// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { AbapProject } from '../parser/abap-project.js';
import { codeUnits, type CodeUnit, type FoundMutation } from './find-mutations.js';

/** A change in the current text of a file, 1-based lines. */
export interface LineChange {
  readonly first: number;
  readonly last: number;
  /** Set if lines were only removed: between `first` and `last`, which are the lines next to the gap */
  readonly removed?: boolean;
}

/** Changes by file, paths as in the project. */
export type FileChanges = ReadonlyMap<string, readonly LineChange[]>;

/**
 * The mutations worth testing after a change:
 *
 * - all in a method, form or function module with a changed line; the whole unit, because a changed line also decides
 *   whether the tests notice the mutants around it;
 * - all of an object whose own tests changed, because only a run shows which code the tests reach.
 *
 * Changes outside code units (declarations, comments between methods) select nothing.
 */
export function selectChanged(
  project: AbapProject,
  mutations: readonly FoundMutation[],
  changes: FileChanges,
): FoundMutation[] {
  const units = new Map<string, CodeUnit[]>();
  const testedAnew = new Set<string>();
  const objectKey = (o: { readonly objectType: string; readonly objectName: string }) =>
    `${o.objectType} ${o.objectName}`;
  for (const unit of codeUnits(project)) {
    if (!(changes.get(unit.file) ?? []).some((c) => touches(unit, c))) {
      continue;
    }
    if (unit.isTest) {
      testedAnew.add(objectKey(unit));
    } else {
      units.set(unit.file, [...(units.get(unit.file) ?? []), unit]);
    }
  }
  // Any change of a test include counts, e.g. to the attributes of a test double or a removed include
  const testIncludes = new Set([...changes.keys()].map(objectOfTestInclude).filter((o) => o !== undefined));
  for (const object of project.objects()) {
    if (object.files.some((f) => testIncludes.has(objectOf(f)))) {
      testedAnew.add(objectKey({ objectType: object.type, objectName: object.name }));
    }
  }
  return mutations.filter((m) => {
    const { line } = m.range.start;
    return testedAnew.has(objectKey(m)) || (units.get(m.file) ?? []).some((u) => u.first <= line && line <= u.last);
  });
}

/**
 * The end statement alone does not count: when a method is added after another one, Git may report the `ENDMETHOD` of
 * the first as new and that of the second as old.
 */
function touches(unit: CodeUnit, change: LineChange): boolean {
  return change.removed === true
    ? unit.first <= change.first && change.last <= unit.last
    : change.first < unit.last && unit.first <= change.last;
}

/** `src/zcl_x.clas.testclasses.abap` → `src/zcl_x.clas` */
function objectOf(file: string): string {
  const slash = file.lastIndexOf('/') + 1;
  return file.slice(0, slash) + file.slice(slash).toLowerCase().split('.').slice(0, 2).join('.');
}

function objectOfTestInclude(file: string): string | undefined {
  return file.toLowerCase().endsWith('.testclasses.abap') ? objectOf(file) : undefined;
}
