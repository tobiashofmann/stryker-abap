// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { DatabaseState, isDatabaseClient } from './database-state.js';

/** The parts of the global `abap` object of `@abaplint/runtime` that hold state. */
export interface AbapRuntime {
  readonly Classes?: Record<string, unknown>;
  readonly types?: Record<string, unknown>;
  readonly builtin?: { readonly sy?: object };
  readonly context?: { readonly databaseConnections?: Record<string, unknown>; readonly cursors?: object };
  readonly eventing?: object;
  readonly dbo?: object;
  internalIdCounter?: number;
  /** Global data of function groups and programs, registered by the postprocessor of `stryker-abap prepare` */
  readonly strykerGlobals?: unknown[];
}

/** An object and its contents when the snapshot was taken. */
type Entry =
  | { readonly kind: 'object'; readonly target: object; readonly keys: PropertyKey[]; readonly values: unknown[] }
  | { readonly kind: 'map'; readonly target: Map<unknown, unknown>; readonly entries: [unknown, unknown][] }
  | { readonly kind: 'set'; readonly target: Set<unknown>; readonly values: unknown[] }
  | { readonly kind: 'bytes'; readonly target: Uint8Array; readonly bytes: Uint8Array };

/** Properties every function has; they never hold ABAP data. */
const FUNCTION_KEYS = new Set<PropertyKey>(['length', 'name', 'prototype', 'arguments', 'caller']);

/**
 * The state of the ABAP runtime right after loading, to go back to before each run: static attributes and the objects
 * they reference, global data of function groups and programs, `sy`, memory and event registrations, and the contents
 * of SQLite databases. Without it a mutant would leave its state to the next one in the same process.
 *
 * The transpiled modules cannot be loaded anew and keep references to their data, so the values are put back into the
 * same objects. Only ABAP data, instances of ABAP classes and plain containers are followed; host objects such as
 * database clients, consoles or sockets are left alone.
 */
export class RuntimeState {
  private readonly entries: Entry[] = [];
  private readonly databases: DatabaseState[] = [];
  private readonly internalIdCounter: number | undefined;

  private constructor(
    private readonly abap: AbapRuntime,
    private readonly onWarning: (message: string) => void,
  ) {
    this.internalIdCounter = abap.internalIdCounter;
  }

  static async capture(abap: AbapRuntime, onWarning: (message: string) => void): Promise<RuntimeState> {
    const state = new RuntimeState(abap, onWarning);
    state.collect();
    for (const [name, client] of Object.entries(abap.context?.databaseConnections ?? {})) {
      const database = isDatabaseClient(client) ? await attempt(() => DatabaseState.capture(client)) : undefined;
      if (database instanceof DatabaseState) {
        state.databases.push(database);
      } else {
        onWarning(
          `the contents of database connection ${name} cannot be reset between mutants` +
            (database instanceof Error ? `: ${database.message}` : ' (only SQLite is supported)'),
        );
      }
    }
    return state;
  }

  /** Puts everything back. A database that cannot be reset only gives a warning: the run is still worth more than none. */
  async restore(): Promise<void> {
    const cursors = this.abap.context?.cursors;
    for (const database of this.databases) {
      const failed = await attempt(() => database.restore(cursors));
      if (failed instanceof Error) {
        this.onWarning(`the database could not be reset after a mutant: ${failed.message}`);
      }
    }
    for (const entry of this.entries) {
      restoreEntry(entry);
    }
    if (this.internalIdCounter !== undefined) {
      this.abap.internalIdCounter = this.internalIdCounter;
    }
  }

  private collect(): void {
    const { abap } = this;
    const classes = new Set<unknown>(Object.values(abap.Classes ?? {}).filter((c) => typeof c === 'function'));
    const types = new Set<unknown>(Object.values(abap.types ?? {}).filter((t) => typeof t === 'function'));
    const constructorOf = (value: object) =>
      (Object.getPrototypeOf(value) as { constructor?: unknown } | null)?.constructor;
    const roots = new Set<unknown>([
      ...classes,
      abap.builtin?.sy,
      abap.context,
      abap.eventing,
      abap.dbo,
      abap.strykerGlobals,
    ]);
    const isFollowed = (value: object): boolean => {
      if (roots.has(value) || Array.isArray(value) || value instanceof Map || value instanceof Set) {
        return true;
      }
      const type = constructorOf(value);
      return type === undefined || type === Object || types.has(type) || classes.has(type);
    };
    const seen = new Set<object>();
    const pending: unknown[] = [...roots];
    // Everything in an ABAP data object is its data, e.g. the internal indexes of a table with unique secondary keys
    const inData = new Set<object>();
    while (pending.length > 0) {
      const target = pending.pop();
      if ((typeof target !== 'object' && typeof target !== 'function') || target === null) {
        continue;
      }
      if (seen.has(target) || isDatabaseClient(target) || !(inData.has(target) || isFollowed(target))) {
        continue;
      }
      seen.add(target);
      if (target instanceof Uint8Array) {
        this.entries.push({ kind: 'bytes', target, bytes: Uint8Array.from(target) });
        continue;
      }
      const isData = types.has(constructorOf(target)) || inData.has(target);
      const follow = (value: unknown) => {
        if (typeof value === 'object' && value !== null) {
          pending.push(value);
          // An ABAP object behind a reference is judged on its own
          if (isData && !classes.has(constructorOf(value))) {
            inData.add(value);
          }
        }
      };
      if (target instanceof Map) {
        const entries = [...(target as Map<unknown, unknown>)];
        this.entries.push({ kind: 'map', target, entries });
        entries.flat().forEach(follow);
      } else if (target instanceof Set) {
        const values = [...(target as Set<unknown>)];
        this.entries.push({ kind: 'set', target, values });
        values.forEach(follow);
      }
      const keys = dataKeys(target);
      const values = keys.map((key) => (target as Record<PropertyKey, unknown>)[key]);
      this.entries.push({ kind: 'object', target, keys, values });
      values.forEach(follow);
    }
  }
}

/** The own properties that hold a value (no getters), in order; for arrays only the elements. */
function dataKeys(target: object): PropertyKey[] {
  return Reflect.ownKeys(target).filter((key) => {
    if ((typeof target === 'function' && FUNCTION_KEYS.has(key)) || (Array.isArray(target) && key === 'length')) {
      return false;
    }
    const property = Reflect.getOwnPropertyDescriptor(target, key);
    return property !== undefined && 'value' in property;
  });
}

function restoreEntry(entry: Entry): void {
  if (entry.kind === 'bytes') {
    entry.target.set(entry.bytes);
    return;
  }
  if (entry.kind === 'map') {
    const { target, entries } = entry;
    const now = [...target];
    if (now.length !== entries.length || now.some(([k, v], i) => k !== entries[i]![0] || v !== entries[i]![1])) {
      target.clear();
      entries.forEach(([k, v]) => target.set(k, v));
    }
    return;
  }
  if (entry.kind === 'set') {
    const { target, values } = entry;
    const now = [...target];
    if (now.length !== values.length || now.some((v, i) => v !== values[i])) {
      target.clear();
      values.forEach((v) => target.add(v));
    }
    return;
  }
  const { keys, values } = entry;
  const target = entry.target as Record<PropertyKey, unknown>;
  const now = dataKeys(target);
  if (now.length !== keys.length || now.some((key, i) => key !== keys[i])) {
    // Also the order counts, e.g. for the rows of a hashed table
    now.forEach((key) => Reflect.deleteProperty(target, key));
    if (Array.isArray(target)) {
      target.length = 0;
    }
  }
  keys.forEach((key, i) => {
    if (!Object.is(target[key], values[i]) || !(key in target)) {
      target[key] = values[i];
    }
  });
}

async function attempt<T>(action: () => Promise<T>): Promise<T | Error> {
  try {
    return await action();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}
