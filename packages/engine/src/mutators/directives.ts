// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Comment, Nodes, type ABAPFile } from '@abaplint/core';
import { isCodeStatement } from '../parser/abap-project.js';

/** Whether both are the same statement in the source: abaplint makes one statement of every part of `CLEAR: a, b.` */
function isSameStatement(a: Nodes.StatementNode | undefined, b: Nodes.StatementNode): boolean {
  return a === b || (a?.getColon() !== undefined && a.getColon() === b.getColon());
}

/** Stryker's reason when a disable comment gives none. */
export const DEFAULT_IGNORE_REASON = 'Ignored using a comment';

const WILDCARD = 'all';

/**
 * Stryker's directive (`// Stryker disable next-line EqualityOperator: reason`) in an ABAP comment (`"` or `*`).
 * Unlike Stryker, names may also be `Group.Operator`, as the ABAP report shows them.
 */
const DIRECTIVE = /^[*"]\s?Stryker (disable|restore)(?: (next-line))? ([a-zA-Z0-9., ]+)(?::(.+)?)?/;

interface Directive {
  readonly type: 'disable' | 'restore';
  /** Lower-case names: groups, `group.operator` or `all` */
  readonly names: readonly string[];
  /** `next-line`: the statement it applies to; otherwise everything after the comment */
  readonly target: Nodes.StatementNode | undefined;
  readonly nextLine: boolean;
  readonly reason: string;
  /** Position of the comment: row and column, 1-based */
  readonly row: number;
  readonly column: number;
}

/**
 * The `Stryker disable`/`restore` comments of one file, with Stryker's rules:
 * - `disable next-line <names>[: reason]` applies to the next statement, `disable <names>[: reason]` to everything
 *   after the comment up to a matching `restore`; `restore next-line` lifts a disable for the next statement only.
 * - Names are mutator groups, `Group.Operator` or `all`, case-insensitive, separated by commas.
 * - The latest matching comment decides.
 *
 * Deviation from Stryker: "next line" is the next statement with all its lines and the mutations it carries, not the
 * line after the comment. A `next-line` comment before `IF` covers its condition and `IfBodyRemoval`, one before a
 * `SELECT … WHERE` on several lines covers all of its mutations.
 */
export class FileDirectives {
  readonly #directives: readonly Directive[];

  private constructor(directives: readonly Directive[]) {
    this.#directives = directives;
  }

  static of(file: ABAPFile): FileDirectives {
    const statements = file.getStatements();
    const directives: Directive[] = [];
    statements.forEach((node, index) => {
      if (!(node.get() instanceof Comment)) {
        return;
      }
      const match = DIRECTIVE.exec(node.concatTokens());
      if (match === null) {
        return;
      }
      const [, type, scope, names = '', reason] = match;
      const nextLine = scope === 'next-line';
      directives.push({
        type: type === 'restore' ? 'restore' : 'disable',
        names: names
          .split(',')
          .map((n) => n.trim().toLowerCase())
          .filter((n) => n !== ''),
        target: nextLine ? statements.slice(index + 1).find(isCodeStatement) : undefined,
        nextLine,
        reason: (reason ?? DEFAULT_IGNORE_REASON).trim() || DEFAULT_IGNORE_REASON,
        row: node.getStart().getRow(),
        column: node.getStart().getCol(),
      });
    });
    return new FileDirectives(directives);
  }

  get isEmpty(): boolean {
    return this.#directives.length === 0;
  }

  /** The names the comments use, as written in the comment (lower case), without `all`, for warnings. */
  usedNames(): { name: string; row: number }[] {
    return this.#directives.flatMap((d) => d.names.filter((n) => n !== WILDCARD).map((name) => ({ name, row: d.row })));
  }

  /**
   * Why a mutation of a group and operator on a statement is ignored, or `undefined`. Only comments before the
   * statement count, as in Stryker.
   */
  ignoreReason(statement: Nodes.StatementNode, group: string, operator: string): string | undefined {
    const names = [group.toLowerCase(), `${group}.${operator}`.toLowerCase()];
    const start = statement.getStart();
    for (let i = this.#directives.length - 1; i >= 0; i--) {
      const d = this.#directives[i]!;
      const before = d.row < start.getRow() || (d.row === start.getRow() && d.column < start.getCol());
      if (!before || (d.nextLine && !isSameStatement(d.target, statement))) {
        continue;
      }
      if (d.names.includes(WILDCARD) || names.some((n) => d.names.includes(n))) {
        return d.type === 'disable' ? d.reason : undefined;
      }
    }
    return undefined;
  }
}
