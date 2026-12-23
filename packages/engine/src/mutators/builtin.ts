// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { AbapMutator } from './abap-mutator.js';
import { abapIntegerArithmetic, abapNumericLiteral, abapRounding } from './abap/arithmetic.js';
import {
  abapForAllEntries,
  abapSqlAggregate,
  abapSqlJoin,
  abapSqlResult,
  abapSqlWhere,
  abapSqlWrite,
} from './abap/open-sql.js';
import { abapAuthority, abapSideEffect } from './abap/side-effects.js';
import { abapAssignment, abapCall, abapClear } from './abap/statement-removal.js';
import { abapStringFunction } from './abap/string-functions.js';
import {
  abapConstructor,
  abapItabModify,
  abapItabRead,
  abapItabSort,
  abapTableExpression,
} from './abap/internal-tables.js';
import { abapCaseSwitch, abapException, abapFlowControl, abapLoopBoundary } from './abap/control-flow.js';
import {
  abapBoolFunction,
  abapEquiv,
  abapInitialCheck,
  abapInterval,
  abapPattern,
  abapReferenceCheck,
  abapStringCompare,
  abapSubrc,
  abapSuppliedCheck,
} from './abap/predicates.js';
import { MutatorRegistry } from './registry.js';
import { arithmeticOperator } from './stryker/arithmetic-operator.js';
import { assignmentOperator } from './stryker/assignment-operator.js';
import { blockStatement } from './stryker/block-statement.js';
import { booleanLiteral } from './stryker/boolean-literal.js';
import { conditionalExpression } from './stryker/conditional-expression.js';
import { equalityOperator } from './stryker/equality-operator.js';
import { logicalOperator } from './stryker/logical-operator.js';
import { methodExpression } from './stryker/method-expression.js';
import { regex } from './stryker/regex.js';
import { stringLiteral } from './stryker/string-literal.js';
import { unaryOperator } from './stryker/unary-operator.js';
import { arrayDeclaration, objectLiteral } from './stryker/value-constructor.js';

/**
 * The built-in mutators: the Stryker groups and the ABAP specific groups. Where both yield the same mutation, the
 * Stryker group keeps it.
 */
export const builtinMutators: readonly AbapMutator[] = [
  arithmeticOperator,
  arrayDeclaration,
  assignmentOperator,
  blockStatement,
  booleanLiteral,
  conditionalExpression,
  equalityOperator,
  logicalOperator,
  methodExpression,
  objectLiteral,
  regex,
  stringLiteral,
  unaryOperator,
  // ABAP specific (section 6.3)
  abapInitialCheck,
  abapReferenceCheck,
  abapSuppliedCheck,
  abapSubrc,
  abapStringCompare,
  abapPattern,
  abapInterval,
  abapEquiv,
  abapBoolFunction,
  abapIntegerArithmetic,
  abapRounding,
  abapNumericLiteral,
  abapLoopBoundary,
  abapFlowControl,
  abapCaseSwitch,
  abapException,
  abapItabSort,
  abapItabRead,
  abapItabModify,
  abapTableExpression,
  abapConstructor,
  abapStringFunction,
  abapSqlWhere,
  abapSqlResult,
  abapSqlAggregate,
  abapSqlJoin,
  abapForAllEntries,
  abapAuthority,
  abapSideEffect,
  abapCall,
  abapClear,
  abapAssignment,
  abapSqlWrite,
];

/** A registry with all built-in mutators. */
export function createDefaultRegistry(): MutatorRegistry {
  return new MutatorRegistry(builtinMutators);
}
