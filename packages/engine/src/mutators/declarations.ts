// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { Statements, type Nodes } from '@abaplint/core';

/** Declarative statements: not switchable. */
const DECLARATIONS = [
  Statements.Data,
  Statements.DataBegin,
  Statements.DataEnd,
  Statements.Type,
  Statements.TypeBegin,
  Statements.TypeEnd,
  Statements.TypeEnum,
  Statements.TypeEnumBegin,
  Statements.TypeEnumEnd,
  Statements.TypeMesh,
  Statements.TypeMeshBegin,
  Statements.TypeMeshEnd,
  Statements.Constant,
  Statements.ConstantBegin,
  Statements.ConstantEnd,
  Statements.Static,
  Statements.StaticBegin,
  Statements.StaticEnd,
  Statements.FieldSymbol,
  Statements.Ranges,
  Statements.Tables,
  Statements.IncludeType,
  Statements.TypePools,
] as const;

/** Whether the statement only declares something (`DATA`, `TYPES`, `CONSTANTS`, `FIELD-SYMBOLS`, ...). */
export function isDeclaration(node: Nodes.StatementNode): boolean {
  const statement = node.get();
  return DECLARATIONS.some((t) => statement instanceof t);
}
