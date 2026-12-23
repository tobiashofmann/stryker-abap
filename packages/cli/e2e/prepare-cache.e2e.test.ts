// Copyright 2026 Tobias Hofmann
// SPDX-License-Identifier: Apache-2.0

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { appendFile, chmod, cp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

/**
 * `prepare` reuses its last build when nothing changed, and builds anew when sources, rules, plugins, the
 * config or the build itself change. Runs on a copy of fixtures/custom-rules (rules, plugin and disable comments) with
 * one unknown name in a disable comment, so the warning must survive a reused build. Needs the build (npm run build).
 */

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURE = path.join(ROOT, 'fixtures/custom-rules');
const PROJECT = path.join(ROOT, '.stryker-abap/e2e-cache-project');
const BIN = path.join(ROOT, 'packages/cli/dist/bin.js');
const SOURCE = path.join(PROJECT, 'src/zcl_price_calculator.clas.abap');

interface CliRun {
  readonly code: number | null;
  readonly output: string;
}

function cli(args: string[]): Promise<CliRun> {
  return new Promise((resolve, reject) => {
    let output = '';
    const child = spawn(process.execPath, [BIN, ...args], { cwd: PROJECT, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
  });
}

async function prepare(...args: string[]): Promise<{ reused: boolean; seconds: number; output: string }> {
  const run = await cli(['prepare', ...args]);
  expect(run.code, run.output).toBe(0);
  const match = /(prepared|reused the unchanged build) in (\d+\.\d+) s/.exec(run.output);
  expect(match, run.output).not.toBeNull();
  return { reused: match![1] !== 'prepared', seconds: Number(match![2]), output: run.output };
}

const WARNING = "no mutator named 'nosuchmutator'";

beforeAll(async () => {
  if (!existsSync(BIN)) {
    throw new Error('packages/cli/dist is missing: run npm run build');
  }
  await rm(PROJECT, { recursive: true, force: true });
  // The open-abap clone of the fixture comes along, so the copy needs no download
  await cp(FIXTURE, PROJECT, {
    recursive: true,
    filter: (source) => {
      const relative = path.relative(FIXTURE, source).split(path.sep);
      return (
        relative[0] !== 'reports' &&
        (relative[0] !== '.stryker-abap' || relative[1] === undefined || relative[1] === 'cache')
      );
    },
  });
  for (const file of await readdir(path.join(PROJECT, 'src'))) {
    await chmod(path.join(PROJECT, 'src', file), 0o644);
  }
  const source = await readFile(SOURCE, 'utf8');
  await writeFile(
    SOURCE,
    source.replace(
      '  METHOD add.\n',
      '  METHOD add.\n    " Stryker disable next-line NoSuchMutator: test of the warning\n',
    ),
  );
});

describe('prepare cache (end to end)', () => {
  it('reuses the unchanged build, much faster and with the same result and warnings', async () => {
    const first = await prepare();
    expect(first.reused).toBe(false);
    expect(first.output).toContain(WARNING);
    const mapping = await readFile(path.join(PROJECT, '.stryker-abap/mapping.json'), 'utf8');

    const second = await prepare();
    expect(second.reused).toBe(true);
    expect(second.output).toContain(WARNING);
    expect(second.output).toContain('stryker-abap: 5 mutants, 0 compile errors, 6 ignored, 5 tests');
    expect(second.seconds).toBeLessThan(first.seconds / 3);
    expect(await readFile(path.join(PROJECT, '.stryker-abap/mapping.json'), 'utf8')).toBe(mapping);
  });

  it('builds anew after a change of an ABAP source, the rules, a plugin or the config', async () => {
    const changes: [string, () => Promise<void>][] = [
      ['ABAP source', () => appendFile(SOURCE, '* changed\n')],
      ['rules file', () => appendFile(path.join(PROJECT, 'stryker-abap.rules.json'), '\n')],
      ['plugin', () => appendFile(path.join(PROJECT, 'mutators/clear-removal.mjs'), '// changed\n')],
      [
        'config',
        async () => {
          const config = path.join(PROJECT, 'stryker.config.mjs');
          await writeFile(
            config,
            (await readFile(config, 'utf8')).replace("'ArithmeticOperator'", "'ArithmeticOperator', 'StringLiteral'"),
          );
        },
      ],
      ['missing mapping.json', () => rm(path.join(PROJECT, '.stryker-abap/mapping.json'))],
    ];
    for (const [what, change] of changes) {
      await change();
      expect((await prepare()).reused, `after a change of the ${what}`).toBe(false);
      expect((await prepare()).reused, `unchanged after the ${what}`).toBe(true);
    }
  });

  it('builds anew with --no-cache, and Stryker runs on a reused build', async () => {
    expect((await prepare('--no-cache')).reused).toBe(false);
    const run = await cli(['run']);
    expect(run.code, run.output).toBe(0);
    expect(run.output).toContain('reused the unchanged build');
    expect(run.output).toMatch(/stryker-abap: prepare \d+\.\d+ s, Stryker \d+\.\d+ s, total \d+\.\d+ s/);
    const report = JSON.parse(await readFile(path.join(PROJECT, 'reports/mutation/mutation.json'), 'utf8')) as {
      files: Record<string, { mutants: { status: string }[] }>;
    };
    const statuses = Object.values(report.files).flatMap((f) => f.mutants.map((m) => m.status));
    expect(statuses.filter((s) => s === 'Killed').length).toBeGreaterThanOrEqual(5);
    expect(statuses).not.toContain('Survived');
  });

  it('with incremental: reuses all results of a reused build, tests a changed ABAP statement again', async () => {
    const config = path.join(PROJECT, 'stryker.config.mjs');
    await writeFile(
      config,
      (await readFile(config, 'utf8')).replace('  concurrency: 2,', '  concurrency: 2,\n  incremental: true,'),
    );
    await rm(path.join(PROJECT, 'reports'), { recursive: true, force: true });
    const full = await cli(['run']);
    expect(full.code, full.output).toBe(0);
    expect(full.output).toContain('a full mutation testing run will be performed');

    const again = await cli(['run']);
    expect(again.output).toContain('reused the unchanged build');
    expect(again.output).not.toContain('dropped');
    const reused = /(\d+) of \d+ mutant result\(s\) are reused/.exec(again.output);
    expect(reused, again.output).not.toBeNull();
    const all = Number(reused![1]);

    // The statement changes, the switch literal stays `true`: only the marker after it names the new mutant
    await writeFile(
      SOURCE,
      (await readFile(SOURCE, 'utf8')).replace('mv_total = mv_total + iv_amount.', 'mv_total = iv_amount + mv_total.'),
    );
    const changed = await cli(['run']);
    expect(changed.code, changed.output).toBe(0);
    expect(changed.output).toContain('stryker-abap: incremental: 1 result of changed ABAP mutants dropped');
    expect(changed.output).toContain(`${all - 1} of `);
  });
});
