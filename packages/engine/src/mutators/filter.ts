// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import type { AbapMutator } from './abap-mutator.js';
import type { MutatorRegistry } from './registry.js';
import { closest } from '../similar-names.js';

/**
 * Stryker's JS mutators without an ABAP counterpart. A config copied from a JS project may name them in
 * `mutator.excludedMutations`; they select nothing here, but are no mistake.
 */
export const STRYKER_JS_ONLY_MUTATORS: readonly string[] = [
  'ArrowFunction',
  'CallExpression',
  'OptionalChaining',
  'UpdateOperator',
];

/**
 * Selection of mutators, as in `abap.mutators` and `mutator.excludedMutations`.
 * A pattern is `*` (everything), a group (`EqualityOperator`) or one operator (`EqualityOperator.LessThanBoundary`).
 */
export interface MutatorFilterOptions {
  /** Default `['*']` */
  readonly include?: readonly string[];
  /** Default `[]`; wins over `include` */
  readonly exclude?: readonly string[];
}

const ALL = '*';

/**
 * Decides which operators run. Operators a mutator lists in `defaultDisabled` only run when `include`
 * names them as `Group.Operator`; `*` and the group name alone do not switch them on.
 */
export class MutatorFilter {
  readonly #include: ReadonlySet<string>;
  readonly #exclude: ReadonlySet<string>;
  readonly #withDisabled: boolean;

  constructor(options: MutatorFilterOptions = {}, withDisabled = false) {
    this.#include = new Set(options.include ?? [ALL]);
    this.#exclude = new Set(options.exclude ?? []);
    this.#withDisabled = withDisabled;
  }

  /** Every operator of every mutator, including those that are off by default (for tests and catalogs). */
  static everything(): MutatorFilter {
    return new MutatorFilter({}, true);
  }

  /** Whether any operator of the mutator can run. */
  isMutatorActive(mutator: AbapMutator): boolean {
    const operators = mutator.operators ?? [];
    if (operators.length === 0) {
      return this.#matches(mutator.name, undefined, false);
    }
    return operators.some((op) => this.isActive(mutator, op));
  }

  /** Whether the operator of the mutator runs. */
  isActive(mutator: AbapMutator, operator: string): boolean {
    const disabled = mutator.defaultDisabled?.includes(operator) ?? false;
    return this.#matches(mutator.name, operator, disabled);
  }

  #matches(group: string, operator: string | undefined, disabledByDefault: boolean): boolean {
    const qualified = operator === undefined ? undefined : `${group}.${operator}`;
    if (
      this.#exclude.has(ALL) ||
      this.#exclude.has(group) ||
      (qualified !== undefined && this.#exclude.has(qualified))
    ) {
      return false;
    }
    if (qualified !== undefined && this.#include.has(qualified)) {
      return true;
    }
    if (disabledByDefault && !this.#withDisabled) {
      return false;
    }
    return this.#include.has(ALL) || this.#include.has(group);
  }
}

/**
 * The patterns of `include`/`exclude` that name no mutator or operator of the registry, each with a suggestion:
 * `abap.mutators.exclude: unknown mutator "EqualityOperatr"; did you mean "EqualityOperator"?`. A typo would
 * otherwise select nothing without a word.
 */
export function unknownMutatorNames(options: MutatorFilterOptions, registry: MutatorRegistry): string[] {
  const names = registry.list().flatMap((m) => [m.name, ...(m.operators ?? []).map((op) => `${m.name}.${op}`)]);
  const known = new Set([ALL, ...names, ...STRYKER_JS_ONLY_MUTATORS]);
  const problems: string[] = [];
  for (const key of ['include', 'exclude'] as const) {
    for (const pattern of options[key] ?? []) {
      if (!known.has(pattern)) {
        const suggestion = closest(pattern, names);
        problems.push(
          `abap.mutators.${key}: unknown mutator "${pattern}"` +
            (suggestion === undefined ? '' : `; did you mean "${suggestion}"?`),
        );
      }
    }
  }
  return problems;
}
