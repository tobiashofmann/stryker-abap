// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, readFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * `stryker-abap run` in a project without a config file: only the folder src of fixtures/custom-rules. Stryker itself
 * has to start with the options of the command alone, with the plugins and ABAP reporters of the defaults. Needs the
 * build (npm run build).
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURE = path.join(ROOT, 'fixtures/custom-rules');
const PROJECT = path.join(ROOT, '.stryker-abap/e2e-no-config-project');
const BIN = path.join(ROOT, 'packages/cli/dist/bin.js');

beforeAll(async () => {
  if (!existsSync(BIN)) {
    throw new Error('packages/cli/dist is missing: run npm run build');
  }
  await rm(PROJECT, { recursive: true, force: true });
  await cp(path.join(FIXTURE, 'src'), path.join(PROJECT, 'src'), { recursive: true });
  // The open-abap clone of the fixture, if there is one, saves a download
  const cache = path.join(FIXTURE, '.stryker-abap/cache');
  if (existsSync(cache)) {
    await cp(cache, path.join(PROJECT, '.stryker-abap/cache'), { recursive: true });
  }
});

describe('stryker-abap run without a config file (end to end)', () => {
  it('tests the ABAP code in src and writes the ABAP reports', async () => {
    expect((await readdir(PROJECT)).filter((file) => file.includes('stryker.conf'))).toEqual([]);
    let output = '';
    const code = await new Promise<number | null>((resolve, reject) => {
      const child = spawn(process.execPath, [BIN, 'run'], { cwd: PROJECT, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
      child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
      child.on('error', reject);
      child.on('close', resolve);
    });
    expect(code, output).toBe(0);
    expect(output).toContain('no config file, using the defaults (ABAP code in src)');
    expect(existsSync(path.join(PROJECT, 'reports/mutation/mutation.html'))).toBe(true);
    const report = JSON.parse(await readFile(path.join(PROJECT, 'reports/mutation/mutation.json'), 'utf8')) as {
      files: Record<string, { mutants: { status: string }[] }>;
    };
    const mutants = report.files['src/zcl_price_calculator.clas.abap']!.mutants;
    expect(mutants.filter((m) => m.status === 'Killed').length).toBeGreaterThan(0);
  });
});
