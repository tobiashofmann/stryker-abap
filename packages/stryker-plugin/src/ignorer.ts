// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { MARKER_PREFIX } from '@abap/stryker-engine';
import type { Ignorer, NodePath } from '@stryker-mutator/api/ignore';

/** Reason Stryker shows for every ignored node. */
export const IGNORE_REASON = 'stryker-abap: no ABAP mutant';

/** The part of a Babel node the ignorer reads. */
interface Node {
  readonly type: string;
  readonly operator?: string;
  readonly leadingComments?: readonly { readonly value: string }[] | null;
  readonly trailingComments?: readonly { readonly value: string }[] | null;
}

/** The mutant ID of a switch literal `true /*stryker-abap:<id>*\/`, `undefined` for any other node. */
export function switchIdOf(node: Node): string | undefined {
  if (node.type !== 'BooleanLiteral') {
    return undefined;
  }
  for (const comment of [...(node.trailingComments ?? []), ...(node.leadingComments ?? [])]) {
    const text = comment.value.trim();
    if (text.startsWith(MARKER_PREFIX) && text.length > MARKER_PREFIX.length) {
      return text.slice(MARKER_PREFIX.length);
    }
  }
  return undefined;
}

/**
 * Ignore plugin `abap-markers`: of the JS mutants Stryker finds in the transpiled code, only the
 * switch literals stay, so there is exactly one Stryker mutant per ABAP mutant. All other JS mutators are switched off
 * by `excludedMutations`; `BooleanLiteral` also mutates other literals and removes `!`, both are ignored here.
 */
export class AbapMarkersIgnorer implements Ignorer {
  shouldIgnore(path: NodePath): string | undefined {
    const { node } = path as { node: Node };
    if (node.type === 'BooleanLiteral') {
      return switchIdOf(node) === undefined ? IGNORE_REASON : undefined;
    }
    if (node.type === 'UnaryExpression' && node.operator === '!') {
      return IGNORE_REASON;
    }
    return undefined;
  }
}
