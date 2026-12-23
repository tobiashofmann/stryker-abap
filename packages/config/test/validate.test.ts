// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import { ABAP_VERSIONS } from '@abap/stryker-engine';
import { defineAbapConfig, validateAbapOptions } from '@abap/stryker-config';

describe('validateAbapOptions', () => {
  it('accepts a complete config', () => {
    expect(
      validateAbapOptions({
        sourceDirs: ['src'],
        dependencyDirs: ['deps'],
        workDir: '.stryker-abap',
        mutators: { include: ['*'], exclude: ['StringLiteral'] },
        downport: true,
        setup: { filename: 'setup.mjs', preFunction: 'setup' },
        openAbap: false,
        authorityCheck: true,
        customRules: ['stryker-abap.rules.json'],
        mutatorPlugins: ['mutators/*.mjs'],
      }),
    ).toEqual([]);
  });

  it('reports every problem in Stryker style, with suggestions for unknown options', () => {
    expect(
      validateAbapOptions({
        workDir: 3,
        mutator: {},
        downport: 'yes',
        openAbap: true,
        mutators: { exlude: [] },
        customRules: 'rules.json',
        setup: { filename: 'a' },
      }),
    ).toEqual([
      'Config option "abap" has an unknown property "mutator". Did you mean "mutators"?',
      'Config option "abap.workDir" has the wrong type. It should be a string, but was a number.',
      'Config option "abap.mutators" has an unknown property "exlude". Did you mean "exclude"?',
      'Config option "abap.downport" has the wrong type. It should be a boolean or object, but was a string.',
      'Config option "abap.setup" needs the property "preFunction".',
      'Config option "abap.openAbap" has the wrong type. It should be a false or object, but was a boolean.',
      'Config option "abap.customRules" has the wrong type. It should be a array, but was a string.',
    ]);
  });

  it('knows exactly the ABAP versions of abaplint', () => {
    expect(ABAP_VERSIONS.flatMap((version) => validateAbapOptions({ version }))).toEqual([]);
    const [problem, ...more] = validateAbapOptions({ version: '758' });
    expect(more).toEqual([]);
    expect(problem).toMatch(/^Config option "abap.version" must be one of .*"v758".*, but was "758"\.$/);
    expect(
      [...(problem ?? '').matchAll(/"([^"]+)"/g)]
        .map((m) => m[1])
        .slice(1, -1)
        .sort(),
    ).toEqual([...ABAP_VERSIONS].sort());
  });

  it('makes defineAbapConfig fail with all problems', () => {
    expect(() => defineAbapConfig({ abap: { workdir: 'x' } as never })).toThrow(
      'Invalid stryker-abap config:\n  Config option "abap" has an unknown property "workdir". Did you mean "workDir"?',
    );
  });
});
