// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { runtimeWarning } from '../src/runtime-version.js';

/** A project with its own @abaplint/runtime; returns a folder in it, like the output folder. */
function project(version: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'stryker-abap-runtime-'));
  const pkg = path.join(dir, 'node_modules/@abaplint/runtime');
  mkdirSync(pkg, { recursive: true });
  writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ name: '@abaplint/runtime', version }));
  return path.join(dir, '.stryker-abap/output');
}

describe('runtimeWarning', () => {
  it('names both versions if the project brings another runtime', () => {
    expect(runtimeWarning(project('2.15.1'), project('2.15.6'))).toMatch(
      /@abaplint\/runtime 2\.15\.1 installed, stryker-abap needs 2\.15\.6/,
    );
  });

  it('is silent for the same version', () => {
    expect(runtimeWarning(project('2.15.6'), project('2.15.6'))).toBeUndefined();
  });
});
