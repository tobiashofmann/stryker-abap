// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { compareStrings } from '../compare.js';
import type { AbapMutator, MutatorOrigin } from './abap-mutator.js';

/** Mutator and operator names: PascalCase, as in Stryker (`EqualityOperator`, `LessThanBoundary`). */
const NAME_PATTERN = /^[A-Z][A-Za-z0-9]*$/;

const ORIGIN_ORDER: Record<MutatorOrigin, number> = { stryker: 0, abap: 1, custom: 2 };

/** Catalog entry of a mutator, without behaviour. */
export interface MutatorDescriptor {
  readonly name: string;
  readonly origin: MutatorOrigin;
  readonly description: string;
  readonly operators: readonly string[];
  /** Operators that only run when named explicitly as `Group.Operator` */
  readonly defaultDisabled: readonly string[];
}

/** Registry of all known mutators. Names are unique across built-in mutators, rules and plugins. */
export class MutatorRegistry {
  readonly #mutators = new Map<string, AbapMutator>();

  constructor(mutators: Iterable<AbapMutator> = []) {
    for (const m of mutators) {
      this.register(m);
    }
  }

  register(mutator: AbapMutator): this {
    if (!NAME_PATTERN.test(mutator.name)) {
      throw new Error(`Invalid mutator name "${mutator.name}": use PascalCase, e.g. "AbapInitialCheck".`);
    }
    const invalidOperator = mutator.operators?.find((op) => !NAME_PATTERN.test(op));
    if (invalidOperator !== undefined) {
      throw new Error(`Invalid operator name "${invalidOperator}" in mutator "${mutator.name}": use PascalCase.`);
    }
    const unknownDisabled = mutator.defaultDisabled?.find((op) => !(mutator.operators ?? []).includes(op));
    if (unknownDisabled !== undefined) {
      throw new Error(`Mutator "${mutator.name}" disables the unknown operator "${unknownDisabled}" by default.`);
    }
    if (this.#mutators.has(mutator.name)) {
      throw new Error(`Mutator "${mutator.name}" is already registered.`);
    }
    this.#mutators.set(mutator.name, mutator);
    return this;
  }

  get(name: string): AbapMutator | undefined {
    return this.#mutators.get(name);
  }

  get size(): number {
    return this.#mutators.size;
  }

  /** All mutators, Stryker groups first, then ABAP groups, then custom ones; by name within each. */
  list(): AbapMutator[] {
    return [...this.#mutators.values()].sort(
      (a, b) => ORIGIN_ORDER[a.origin] - ORIGIN_ORDER[b.origin] || compareStrings(a.name, b.name),
    );
  }

  /** The catalog for `list-mutators` and generated documentation. */
  describe(): MutatorDescriptor[] {
    return this.list().map((m) => ({
      name: m.name,
      origin: m.origin,
      description: m.description ?? '',
      operators: [...(m.operators ?? [])],
      defaultDisabled: [...(m.defaultDisabled ?? [])],
    }));
  }
}
