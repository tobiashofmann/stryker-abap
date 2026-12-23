// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { MutatorRegistry, type AbapMutator } from '@abap/stryker-engine';
import { createProgram, formatMutatorJson, formatMutatorTable } from '@abap/stryker-cli';

const mutator = (name: string, origin: AbapMutator['origin'], extra: Partial<AbapMutator> = {}): AbapMutator => ({
  name,
  origin,
  mutate: () => [],
  ...extra,
});

async function run(args: string[], registry?: MutatorRegistry): Promise<string> {
  let out = '';
  const program = createProgram({ ...(registry ? { registry } : {}), write: (text) => (out += text) });
  await program.parseAsync(args, { from: 'user' });
  return out;
}

describe('stryker-abap list-mutators', () => {
  it('reports an empty catalog', async () => {
    expect(await run(['list-mutators'], new MutatorRegistry())).toBe('No mutators registered.\n');
  });

  it('lists the built-in Stryker groups, then the ABAP groups, with the operators that are off by default marked', async () => {
    const out = await run(['list-mutators']);
    const names = out
      .split('\n')
      .slice(2, -1)
      .map((line) => line.split(' ')[0]);
    expect(names.slice(0, 13)).toEqual([
      'ArithmeticOperator',
      'ArrayDeclaration',
      'AssignmentOperator',
      'BlockStatement',
      'BooleanLiteral',
      'ConditionalExpression',
      'EqualityOperator',
      'LogicalOperator',
      'MethodExpression',
      'ObjectLiteral',
      'Regex',
      'StringLiteral',
      'UnaryOperator',
    ]);
    expect(names.slice(13)).toHaveLength(33);
    expect(names.slice(13).every((n) => n?.startsWith('Abap'))).toBe(true);
    expect(out).toContain('BinarySearchRemoval (off)');
    expect(out).toContain('SingleToUpToOneRows (off)');
    expect(out).toContain('WhileBodyRemoval (off)');
    expect(out).toContain('WhileConditionToTrue (off)');
    expect(out).not.toContain('IfBodyRemoval (off)');
  });

  it('prints the built-in catalog as JSON', async () => {
    const { mutators } = JSON.parse(await run(['list-mutators', '--json'])) as { mutators: { name: string }[] };
    expect(mutators).toHaveLength(46);
  });

  it('prints a table with aligned columns', async () => {
    const registry = new MutatorRegistry([
      mutator('AbapSubrc', 'abap', { description: 'sy-subrc checks', operators: ['SubrcNegation'] }),
      mutator('EqualityOperator', 'stryker', { operators: ['LessThanBoundary', 'LessThanNegation'] }),
    ]);

    expect(await run(['list-mutators'], registry)).toBe(
      [
        'Mutator           Origin   Operators                           Description',
        '----------------  -------  ----------------------------------  ---------------',
        'EqualityOperator  stryker  LessThanBoundary, LessThanNegation',
        'AbapSubrc         abap     SubrcNegation                       sy-subrc checks',
        '',
      ].join('\n'),
    );
  });

  it('prints the catalog as JSON', async () => {
    const registry = new MutatorRegistry([mutator('AbapSubrc', 'abap', { operators: ['SubrcNegation'] })]);

    expect(JSON.parse(await run(['list-mutators', '--json'], registry))).toEqual({
      mutators: [
        { name: 'AbapSubrc', origin: 'abap', description: '', operators: ['SubrcNegation'], defaultDisabled: [] },
      ],
    });
  });
});

describe('formatters', () => {
  it('end with a newline', () => {
    expect(formatMutatorTable([])).toMatch(/\n$/);
    expect(formatMutatorJson([])).toMatch(/\n$/);
  });
});
