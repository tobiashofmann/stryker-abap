// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import {
  MutatorRegistry,
  builtinMutators,
  createDefaultRegistry,
  defineAbapMutator,
  type AbapMutator,
} from '@abap/stryker-engine';

const mutator = (name: string, origin: AbapMutator['origin'], extra: Partial<AbapMutator> = {}): AbapMutator => ({
  name,
  origin,
  mutate: () => [],
  ...extra,
});

describe('MutatorRegistry', () => {
  it('lists Stryker groups first, then ABAP groups, then custom ones, by name within each', () => {
    const registry = new MutatorRegistry([
      mutator('CustomRule', 'custom'),
      mutator('AbapSubrc', 'abap'),
      mutator('EqualityOperator', 'stryker'),
      mutator('AbapInitialCheck', 'abap'),
      mutator('ArithmeticOperator', 'stryker'),
    ]);

    expect(registry.list().map((m) => m.name)).toEqual([
      'ArithmeticOperator',
      'EqualityOperator',
      'AbapInitialCheck',
      'AbapSubrc',
      'CustomRule',
    ]);
    expect(registry.size).toBe(5);
  });

  it('orders names by code point, independent of the locale', () => {
    const registry = new MutatorRegistry([mutator('Abapa', 'abap'), mutator('AbapB', 'abap')]);
    expect(registry.list().map((m) => m.name)).toEqual(['AbapB', 'Abapa']);
  });

  it('describes mutators with defaults for description and operators', () => {
    const registry = new MutatorRegistry()
      .register(mutator('AbapSubrc', 'abap'))
      .register(
        mutator('EqualityOperator', 'stryker', { description: 'Comparisons', operators: ['LessThanBoundary'] }),
      );

    expect(registry.describe()).toEqual([
      {
        name: 'EqualityOperator',
        origin: 'stryker',
        description: 'Comparisons',
        operators: ['LessThanBoundary'],
        defaultDisabled: [],
      },
      { name: 'AbapSubrc', origin: 'abap', description: '', operators: [], defaultDisabled: [] },
    ]);
  });

  it('finds mutators by name', () => {
    const m = mutator('AbapSubrc', 'abap');
    const registry = new MutatorRegistry([m]);
    expect(registry.get('AbapSubrc')).toBe(m);
    expect(registry.get('Unknown')).toBeUndefined();
  });

  it('rejects duplicate names', () => {
    const registry = new MutatorRegistry([mutator('AbapSubrc', 'abap')]);
    expect(() => registry.register(mutator('AbapSubrc', 'custom'))).toThrow(
      'Mutator "AbapSubrc" is already registered.',
    );
  });

  it.each(['abapSubrc', 'Abap.Subrc', 'Abap Subrc', '', '1Abap'])('rejects the mutator name "%s"', (name) => {
    expect(() => new MutatorRegistry([mutator(name, 'custom')])).toThrow(`Invalid mutator name "${name}"`);
  });

  it('rejects operators disabled by default that the mutator does not have', () => {
    expect(
      () => new MutatorRegistry([mutator('AbapSubrc', 'abap', { operators: ['A'], defaultDisabled: ['B'] })]),
    ).toThrow('Mutator "AbapSubrc" disables the unknown operator "B" by default.');
  });

  it('rejects invalid operator names', () => {
    expect(() => new MutatorRegistry([mutator('AbapSubrc', 'abap', { operators: ['Ok', 'not-ok'] })])).toThrow(
      'Invalid operator name "not-ok" in mutator "AbapSubrc"',
    );
  });
});

describe('built-in catalog', () => {
  it('contains the 13 Stryker groups, then the 33 ABAP groups', () => {
    const origins = createDefaultRegistry()
      .list()
      .map((m) => m.origin);
    expect(origins.filter((o) => o === 'stryker')).toHaveLength(13);
    expect(origins.filter((o) => o === 'abap')).toHaveLength(33);
    expect(origins).toHaveLength(46);
    expect(origins.indexOf('abap')).toBe(13);
  });

  it('gives every ABAP group a name starting with Abap', () => {
    expect(builtinMutators.filter((m) => m.origin === 'abap' && !m.name.startsWith('Abap'))).toEqual([]);
  });

  it('gives every built-in mutator a description and at least one operator', () => {
    for (const m of builtinMutators) {
      expect(m.description, m.name).toBeTruthy();
      expect(m.operators?.length, m.name).toBeGreaterThan(0);
    }
  });

  it('returns a fresh registry on every call', () => {
    expect(createDefaultRegistry()).not.toBe(createDefaultRegistry());
  });
});

describe('defineAbapMutator', () => {
  it('returns the mutator unchanged', () => {
    const m = mutator('CustomRule', 'custom');
    expect(defineAbapMutator(m)).toBe(m);
  });
});
