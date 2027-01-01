// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, realpathSync } from 'node:fs';
import { cp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * The commands in a project without `node_modules`, as with `npx stryker-abap`: the transpiled code has to find
 * `@abaplint/runtime` although the project does not have it. The project is outside this repository, whose
 * `node_modules` would hide the problem. Needs the build (npm run build).
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURE = path.join(ROOT, 'fixtures/custom-rules');
const BIN = path.join(ROOT, 'packages/cli/dist/bin.js');
const PROJECT = mkdtempSync(path.join(realpathSync(tmpdir()), 'stryker-abap-npx-'));

beforeAll(async () => {
  if (!existsSync(BIN)) {
    throw new Error('packages/cli/dist is missing: run npm run build');
  }
  await cp(path.join(FIXTURE, 'src'), path.join(PROJECT, 'src'), { recursive: true });
  // The open-abap clone of the fixture, if there is one, saves a download
  const cache = path.join(FIXTURE, '.stryker-abap/cache');
  if (existsSync(cache)) {
    await cp(cache, path.join(PROJECT, '.stryker-abap/cache'), { recursive: true });
  }
});

afterAll(() => rm(PROJECT, { recursive: true, force: true }));

async function strykerAbap(args: string[], env: NodeJS.ProcessEnv = {}): Promise<string> {
  let output = '';
  const code = await new Promise<number | null>((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, ...args], {
      cwd: PROJECT,
      env: { ...process.env, NODE_PATH: '', ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', resolve);
  });
  expect(code, output).toBe(0);
  return output;
}

describe('stryker-abap in a project without node_modules (end to end)', () => {
  it('the project does not have the runtime', () => {
    expect(() => createRequire(path.join(PROJECT, 'x.js')).resolve('@abaplint/runtime')).toThrow(/Cannot find module/);
  });

  it('run tests the mutants', async () => {
    const output = await strykerAbap(['run']);
    expect(output).not.toMatch(/WARN|@abaplint\/runtime/);
    const report = JSON.parse(await readFile(path.join(PROJECT, 'reports/mutation/mutation.json'), 'utf8')) as {
      files: Record<string, { mutants: { status: string }[] }>;
    };
    const mutants = report.files['src/zcl_price_calculator.clas.abap']!.mutants;
    expect(mutants.filter((m) => m.status === 'Killed').length).toBeGreaterThan(0);
  });

  it('prepare reuses the build', async () => {
    expect(await strykerAbap(['prepare'])).toContain('reused the unchanged build');
  });

  it('coverage runs the tests; NODE_PATH, as pnpm sets it, does not count as installed', async () => {
    const output = await strykerAbap(['coverage', '--no-html'], { NODE_PATH: path.join(ROOT, 'node_modules') });
    expect(output).not.toContain('warning');
    expect(output).toMatch(/src\/zcl_price_calculator\.clas\.abap\s+[1-9]\d*\/\d+ lines/);
  });
});
