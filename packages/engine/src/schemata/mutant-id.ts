// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import type { FoundMutation } from '../mutators/find-mutations.js';

/** Length of a mutant ID: 12 hex digits (48 bits), short enough for an ABAP literal, long enough to avoid collisions. */
const ID_LENGTH = 12;

/** A mutation with its stable mutant ID. */
export interface IdentifiedMutation extends FoundMutation {
  /** Hex digits, stable while object, code unit, mutator, operator and statement stay the same */
  readonly id: string;
}

/**
 * Gives every mutation a stable ID: the hash of
 * `<object type>:<object name>:<code unit>:<Group>.<Operator>:<statement>:<original>:<replacement>:<index>`.
 *
 * The key holds no line, column or file name: adding a line above a method keeps the IDs of all its mutants. The
 * statement text has its tokens joined by single spaces and whitespace in original and replacement is collapsed, so
 * reformatting does not change the ID either (comments inside a removed range still do). The index counts the earlier mutations
 * with the same key in the given order (the same statement twice in one method). Because the operator is part of
 * the key, excluding one operator does not shift the IDs of the others.
 *
 * Expects the order of {@link findMutations}. Throws if two IDs collide, so a collision cannot mix up two mutants.
 */
export function identifyMutations(mutations: readonly FoundMutation[]): IdentifiedMutation[] {
  const counts = new Map<string, number>();
  const owners = new Map<string, string>();
  return mutations.map((m) => {
    const prefix = [
      m.objectType,
      m.objectName,
      m.codeUnit,
      `${m.mutatorName}.${m.operator}`,
      m.statement,
      oneLine(m.original),
      oneLine(m.replacement),
    ].join('\u0000');
    const index = counts.get(prefix) ?? 0;
    counts.set(prefix, index + 1);
    const key = `${prefix}\u0000${index}`;
    const id = createHash('sha256').update(key).digest('hex').slice(0, ID_LENGTH);
    const owner = owners.get(id);
    if (owner !== undefined) {
      throw new Error(`Mutant ID ${id} is the same for "${readable(owner)}" and "${readable(key)}"`);
    }
    owners.set(id, key);
    return { ...m, id };
  });
}

/** Whitespace (line breaks, indentation) collapsed, so a re-indented body keeps the ID of its removal. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function readable(key: string): string {
  return key.replaceAll('\u0000', ' | ');
}
