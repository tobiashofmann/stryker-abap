// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { linkRuntime, runtimeWarning, usedRuntime } from '../src/runtime-version.js';

const root = mkdtempSync(path.join(tmpdir(), 'stryker-abap-runtime-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** A project, by default without the runtime; returns a folder in it, like the output folder. */
function project(version?: string): string {
  const dir = mkdtempSync(path.join(root, 'p-'));
  if (version === undefined) {
    return path.join(dir, '.stryker-abap/output');
  }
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

  it('is silent if the project has no runtime', () => {
    expect(runtimeWarning(project(), project('2.15.6'))).toBeUndefined();
  });
});

describe('usedRuntime', () => {
  it('is the one of the project if it has one', () => {
    expect(usedRuntime(project('2.15.1'), project('2.15.6'))).toEqual({
      version: '2.15.1',
      specifier: '@abaplint/runtime',
    });
  });

  it('is otherwise the one that comes with stryker-abap, e.g. with npx', async () => {
    const { version, specifier } = usedRuntime(project());
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(specifier).toMatch(/^file:\/\/.*\/@abaplint\/runtime\/.*\.js$/);
    expect(((await import(specifier)) as { default: object }).default).toHaveProperty('ABAP');
  });
});

describe('linkRuntime', () => {
  const MODULE = 'import runtime from "@abaplint/runtime";\nglobalThis.abap = new runtime.ABAP();\n';
  const write = (outputDir: string, code = MODULE) => {
    mkdirSync(outputDir, { recursive: true });
    for (const name of ['init.mjs', '_top.mjs']) {
      writeFileSync(path.join(outputDir, name), code);
    }
    return outputDir;
  };
  const read = (outputDir: string) =>
    ['init.mjs', '_top.mjs'].map((name) => readFileSync(path.join(outputDir, name), 'utf8'));

  it('makes the transpiled code loadable in a project without the runtime', async () => {
    const outputDir = write(project());
    await linkRuntime(outputDir);
    const expected = MODULE.replace('@abaplint/runtime', () => usedRuntime(outputDir).specifier);
    expect(read(outputDir)).toEqual([expected, expected]);
  });

  it('leaves the import alone if the project has the runtime', async () => {
    const outputDir = write(project('2.15.6'));
    await linkRuntime(outputDir);
    expect(read(outputDir)).toEqual([MODULE, MODULE]);
  });

  it('fails if the transpiler writes another import', async () => {
    await expect(linkRuntime(write(project(), 'import "other";\n'))).rejects.toThrow(
      /init\.mjs: import of @abaplint\/runtime not found/,
    );
  });
});
