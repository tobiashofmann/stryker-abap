// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { ABAPFile, Nodes, Token } from '@abaplint/core';
import type { SourceRange } from '../source.js';
import type { AbapMutation } from './abap-mutator.js';
import { rangeOf } from '../parser/abap-project.js';
import { tokenRange } from './stryker/util.js';

/**
 * The chained statements of a file. abaplint splits `CLEAR: a, b.` into `CLEAR a,` and `CLEAR b.`, which share the
 * tokens before the colon.
 */
export class Chains {
  private readonly parts = new Map<Token, Nodes.StatementNode[]>();

  constructor(file: ABAPFile) {
    for (const statement of file.getStatements()) {
      const colon = statement.getColon();
      if (colon !== undefined) {
        this.parts.set(colon, [...(this.parts.get(colon) ?? []), statement]);
      }
    }
  }

  /**
   * Fits a mutation of a chained statement into the chain, or returns `undefined` if that is not possible. A change
   * between two commas stays as it is; removing the statement takes its part with one comma out of the chain. Anything
   * that touches the shared tokens before the colon would change all parts.
   */
  fit(statement: Nodes.StatementNode, mutation: AbapMutation): AbapMutation | undefined {
    const colon = statement.getColon();
    if (colon === undefined) {
      return mutation;
    }
    if (mutation.scope === 'block') {
      return undefined;
    }
    const own = ownTokens(statement, colon);
    const first = own[0];
    const last = own[own.length - 1];
    if (first === undefined || last === undefined || own.length < 2) {
      return undefined;
    }
    if (!isBefore(mutation.range.start, rangeOf(first).start)) {
      return mutation;
    }
    if (mutation.replacement.trim() !== '' || !isSame(mutation.range, rangeOf(statement))) {
      return undefined;
    }
    const parts = this.parts.get(colon) ?? [];
    const index = parts.indexOf(statement);
    const previous = parts[index - 1];
    if (parts.length === 1) {
      return mutation;
    }
    if (index < parts.length - 1 || previous === undefined) {
      return { ...mutation, range: tokenRange(first, last) };
    }
    return { ...mutation, range: tokenRange(previous.getLastToken(), own[own.length - 2]) };
  }
}

function ownTokens(statement: Nodes.StatementNode, colon: Token): Token[] {
  return statement.getTokens().filter((t) => isBefore(rangeOf(colon).start, rangeOf(t).start));
}

function isBefore(a: SourceRange['start'], b: SourceRange['start']): boolean {
  return a.line < b.line || (a.line === b.line && a.column < b.column);
}

function isSame(a: SourceRange, b: SourceRange): boolean {
  return (
    !isBefore(a.start, b.start) && !isBefore(b.start, a.start) && !isBefore(a.end, b.end) && !isBefore(b.end, a.end)
  );
}
