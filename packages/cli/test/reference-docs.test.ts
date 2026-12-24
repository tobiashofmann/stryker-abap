// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs';
import { createDefaultRegistry } from '@abap/stryker-engine';
import { strykerValidationSchema } from '@abap/stryker-plugin';
import { describe, expect, it } from 'vitest';
import { configurationReference, mappingExamples, mutatorReference } from '../src/reference-docs.js';

const docs = new URL('../../../docs/reference/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, docs), 'utf8');
const HINT = 'out of date: run "npm run build && npm run docs:generate"';

describe('generated reference docs', () => {
  it('mutators.md matches the registry and mutator_mapping.md', () => {
    const expected = mutatorReference(createDefaultRegistry().describe(), mappingExamples(read('mutator_mapping.md')));
    expect(read('mutators.md'), `mutators.md ${HINT}`).toBe(expected);
  });

  it('configuration.md matches the options schema', () => {
    expect(read('configuration.md'), `configuration.md ${HINT}`).toBe(configurationReference(strykerValidationSchema));
  });

  it('mutator_mapping.md names only operators the registry knows', () => {
    const known = new Set(
      createDefaultRegistry()
        .describe()
        .flatMap((m) => m.operators.map((op) => `${m.name}.${op}`)),
    );
    const unknown = [...mappingExamples(read('mutator_mapping.md')).keys()].filter((name) => !known.has(name));
    expect(unknown).toEqual([]);
  });

  it('reads examples from mapping rows, also with escaped pipes and several operators', () => {
    const examples = mappingExamples(
      [
        '| # | Category | Mutation | Origin | Method | Test class | Operator |',
        '|---|---|---|---|---|---|---|',
        '| 7 | Logical | `a \\| b` → `a & b` | Stryker | `m` | ltc | `G.One`, `G.Two` *(off)* |',
        '| 8 | Logical | `c` → `d` | Stryker | `n` | ltc | `G.One` |',
        '| 9 | n/a | `x` | n/a | – | – | – |',
      ].join('\n'),
    );
    expect(Object.fromEntries(examples)).toEqual({
      'G.One': [
        { row: 7, mutation: '`a \\| b` → `a & b`' },
        { row: 8, mutation: '`c` → `d`' },
      ],
      'G.Two': [{ row: 7, mutation: '`a \\| b` → `a & b`' }],
    });
  });

  it('lists every option with type, required flag and default', () => {
    const text = configurationReference({
      properties: {
        top: {
          description: 'Top options',
          properties: {
            name: { type: 'string', default: 'x', description: 'A | B \\ C' },
            list: { type: 'array', items: { type: 'string' } },
            mode: {
              oneOf: [{ const: false }, { type: 'object', properties: { dir: { type: 'string' } }, required: ['dir'] }],
            },
          },
        },
      },
    });
    expect(text).toContain('## `top`\n\nTop options.\n');
    expect(text).toContain('| `top.name` | string | `"x"` | A \\| B \\\\ C |');
    expect(text).toContain('| `top.list` | string[] | – | – |');
    expect(text).toContain('| `top.mode` | `false` \\| object | – | – |');
  });
});
