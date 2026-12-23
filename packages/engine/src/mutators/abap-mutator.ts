// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { Nodes } from '@abaplint/core';
import type { AbapProject, AbapStatement } from '../parser/abap-project.js';
import type { SourceRange } from '../source.js';

/** A node a mutator can mutate: a whole statement or an expression inside it. */
export type AbapNode = Nodes.StatementNode | Nodes.ExpressionNode;

/** Where a mutator was defined. */
export type MutatorOrigin = 'stryker' | 'abap' | 'custom';

/** The code statements of a block body (comments and empty statements left out), in source order. */
export interface BlockBody {
  readonly statements: readonly Nodes.StatementNode[];
}

/** Context passed to {@link AbapMutator.mutate}. */
export interface MutatorContext {
  readonly project: AbapProject;
  /** The statement that contains the node */
  readonly statement: AbapStatement;
  /** The original source text of a range in the statement's file */
  textOf(range: SourceRange): string;
  /**
   * The body of the block that `statement` opens (`METHOD`, `IF`, `ELSEIF`, `ELSE`, `LOOP`, `DO`, `WHILE`,
   * `WHEN`, `WHEN OTHERS`, `TRY`, `CATCH`, ...), or `undefined` if it opens none.
   */
  bodyOf(statement: Nodes.StatementNode): BlockBody | undefined;
  /**
   * The structures around a statement of the code unit, innermost first: for `EXIT` inside `LOOP … ENDLOOP` in a
   * method `[Body, Loop, Body, Method]`. Empty for statements outside the code unit.
   */
  enclosing(statement: Nodes.StatementNode): readonly Nodes.StructureNode[];
}

/** One mutation proposed by a mutator, in terms of the original source. */
export interface AbapMutation {
  /** Operator name within the group, e.g. `LessThanBoundary` */
  readonly operator: string;
  /** Token range in the original source that is replaced */
  readonly range: SourceRange;
  /** ABAP text of the replacement; empty removes the range */
  readonly replacement: string;
  /** `block` when the mutation sits in a block header and the whole construct must be duplicated */
  readonly scope: 'statement' | 'block';
  readonly description?: string;
}

export interface AbapMutator {
  /** Group name, e.g. `EqualityOperator` or `AbapInitialCheck`; used in `excludedMutations` */
  readonly name: string;
  /** `stryker` = Stryker's standard name, `abap` = ABAP specific, `custom` = user rule */
  readonly origin: MutatorOrigin;
  /** Short description for `list-mutators` and the documentation */
  readonly description?: string;
  /** Operator names the mutator can produce, for `Group.Operator` filters and the catalog */
  readonly operators?: readonly string[];
  /**
   * Operators that are off unless named explicitly as `Group.Operator` (known equivalent mutants or
   * mutants that can loop forever)
   */
  readonly defaultDisabled?: readonly string[];
  /** Yields mutations for a node (statement or expression) */
  mutate(node: AbapNode, ctx: MutatorContext): Iterable<AbapMutation>;
}

/** Identity helper that gives mutator plugins type checking. */
export function defineAbapMutator<T extends AbapMutator>(mutator: T): T {
  return mutator;
}
