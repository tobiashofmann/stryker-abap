// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { ABAPObject, MemoryFile, Registry, Statements } from '@abaplint/core';

const SWITCH = /^IF\s+zcl_stryker_abap=>original\(\s*'([0-9a-f]+)'\s*\)/i;

/**
 * The ID of the mutant whose branch contains the line (1-based), read from the switch points in the code itself: for
 * code whose lines are not those of the schemata any more, e.g. after the downport. `undefined` in the original code.
 */
export function switchedVariantAt(file: string, code: string, line: number): string | undefined {
  const [object] = new Registry().addFile(new MemoryFile(file, code)).parse().getObjects();
  const statements = object instanceof ABAPObject ? (object.getABAPFiles()[0]?.getStatements() ?? []) : [];
  const open: { readonly mutant: string | undefined; isElse: boolean }[] = [];
  for (const statement of statements) {
    if (statement.getStart().getRow() > line) {
      break;
    }
    if (statement.getEnd().getRow() >= line) {
      return open.find((o) => o.mutant !== undefined && o.isElse)?.mutant;
    }
    const type = statement.get();
    const innermost = open.at(-1);
    if (type instanceof Statements.If) {
      open.push({ mutant: SWITCH.exec(statement.concatTokens())?.[1], isElse: false });
    } else if (type instanceof Statements.Else && innermost !== undefined) {
      innermost.isElse = true;
    } else if (type instanceof Statements.EndIf) {
      open.pop();
    }
  }
  return undefined;
}
