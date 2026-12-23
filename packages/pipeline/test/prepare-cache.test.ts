// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { cacheKey, cachedBuild, writeManifest, type CacheInputs } from '../src/prepare-cache.js';

const root = mkdtempSync(path.join(tmpdir(), 'stryker-abap-cache-'));
afterAll(() => rmSync(root, { recursive: true, force: true }));

function folderWith(files: Record<string, string>): string {
  const dir = path.join(root, `d-${Math.random().toString(16).slice(2)}`);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), content);
  }
  return dir;
}

const inputs = (dir: string, extra: Partial<CacheInputs> = {}): CacheInputs => ({
  settings: { mutate: null },
  folders: [{ label: 'source:src', dir }],
  files: [],
  ...extra,
});

describe('cacheKey', () => {
  it('depends on contents and settings, not on where the project is', async () => {
    const files = { 'zcl_a.clas.abap': 'CLASS zcl_a.', 'sub/zcl_b.clas.xml': '<xml/>' };
    const a = folderWith(files);
    const b = folderWith(files);
    expect(await cacheKey(inputs(a))).toBe(await cacheKey(inputs(b)));
    expect(await cacheKey(inputs(a, { settings: { mutate: ['src/**'] } }))).not.toBe(await cacheKey(inputs(a)));
    const before = await cacheKey(inputs(a));
    writeFileSync(path.join(a, 'sub/zcl_b.clas.xml'), '<xml />');
    expect(await cacheKey(inputs(a))).not.toBe(before);
  });

  it('counts a renamed or added file, but not .git, node_modules or excluded folders', async () => {
    const dir = folderWith({ 'zcl_a.clas.abap': 'x' });
    const before = await cacheKey(inputs(dir, { exclude: [path.join(dir, '.stryker-abap')] }));
    writeFileSync(path.join(dir, 'zcl_c.clas.abap'), 'x');
    expect(await cacheKey(inputs(dir))).not.toBe(before);
    rmSync(path.join(dir, 'zcl_c.clas.abap'));
    for (const ignored of ['.git/HEAD', 'node_modules/x/index.js', '.stryker-abap/mapping.json']) {
      mkdirSync(path.dirname(path.join(dir, ignored)), { recursive: true });
      writeFileSync(path.join(dir, ignored), 'changed');
    }
    expect(await cacheKey(inputs(dir, { exclude: [path.join(dir, '.stryker-abap')] }))).toBe(before);
  });

  it('hashes single files, also missing ones', async () => {
    const dir = folderWith({ 'rules.json': '{"rules":[]}' });
    const file = path.join(dir, 'rules.json');
    const withRules = await cacheKey(inputs(dir, { files: [{ label: 'rules:rules.json', file }] }));
    const missing = await cacheKey(inputs(dir, { files: [{ label: 'rules:other.json', file: path.join(dir, 'x') }] }));
    expect(withRules).not.toBe(missing);
    writeFileSync(file, '{"rules": []}');
    expect(await cacheKey(inputs(dir, { files: [{ label: 'rules:rules.json', file }] }))).not.toBe(withRules);
  });
});

describe('cachedBuild', () => {
  it('reuses only a build with the same key whose files are all there', async () => {
    const dir = folderWith({ 'mapping.json': '{}' });
    const manifest = path.join(dir, 'prepare-cache.json');
    const required = [path.join(dir, 'mapping.json')];
    expect(await cachedBuild(manifest, 'k', required)).toBeUndefined();
    await writeManifest(manifest, { key: 'k', warnings: ['w'], timings: [{ stage: 's', ms: 1 }] });
    expect(await cachedBuild(manifest, 'k', required)).toMatchObject({ key: 'k', warnings: ['w'] });
    expect(await cachedBuild(manifest, 'other', required)).toBeUndefined();
    expect(await cachedBuild(manifest, 'k', [...required, path.join(dir, 'tests.json')])).toBeUndefined();
    writeFileSync(manifest, '{ broken');
    expect(await cachedBuild(manifest, 'k', required)).toBeUndefined();
  });
});
